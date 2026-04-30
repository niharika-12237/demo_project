# Implementation Plan: Translate (Move) Map Features

This document is the actionable HLD + LLD for the goals in
[requirement.md](./requirement.md) §8. It describes how the Translate
feature plugs into the existing refactored architecture (see
[../RefactorCode/implementation-plan.md](../RefactorCode/implementation-plan.md))
and, while doing so, evolves the architecture to be **independent of
"mode"** — interactions become self-describing tools and a single
orchestrator activates one at a time. This makes adding future tools
(Modify, Delete, Snap, Measure, …) a one-file change.

The current codebase already has a clean separation: pure OpenLayers
modules in `src/openlayers/*`, small React lifecycle hooks in
`src/hooks/*`, and presentational components in `src/components/*`
composed by `src/pages/MapPage.tsx`. Translate adds two new ideas on
top: a **Tool registry** (`src/tools/*`) and a **Selection store**
(`src/hooks/useSelection.ts`).

---

## 1. Context (starting state)

- Drawing works through `src/hooks/useDraw.ts`, which owns one active
  `Draw` interaction and routes its features to the right
  `VectorSource` via `src/openlayers/draw.ts`. The hook **recreates
  the Draw on every mode start** — that is exactly the kind of mode
  coupling we want to remove.
- Persistence works through `src/hooks/usePersistence.ts` and
  `src/openlayers/storage.ts`: hydrate-then-subscribe, with autosave
  triggered on `addfeature`. A translated feature mutates an existing
  geometry, so autosave needs to also fire on `changefeature`.
- The page renders a `MapView` shell plus three control bars
  (`ZoomControls`, `DrawToolbar`, `BasemapSwitcher`) — all stateless,
  callback-driven. `DrawToolbar` is hand-crafted and knows about each
  draw button individually.
- There is no notion of a "tool" or a "mode" today. Drawing buttons
  start a new draw; clicking a feature does nothing.

What we deliberately do NOT change:
- The folder convention.
- The shape of `VectorBundle`.
- The hydrate-then-subscribe order in `usePersistence`.
- `MapView`, `ZoomControls`, `BasemapSwitcher` (untouched).

What we DO change beyond just adding Translate:
- Replace `useDraw` and the would-be `useSelectTranslate` with a
  single **tool orchestrator** (`useTools`) plus per-tool definition
  files.
- Replace the hand-crafted `DrawToolbar` with a generic data-driven
  `<Toolbar>` that any tool group can render through.
- Hoist the selected-feature collection out of any hook into a
  standalone `useSelection` hook so future tools (Modify, Delete,
  Duplicate) can read and write the same selection.
- Introduce a tiny **feature-event bus** (`document` `CustomEvent`s)
  as the single contract between tools and storage (and any future
  cross-cutting concern: telemetry, undo/redo, dirty-state UI).
  Storage no longer subscribes to OL source events directly.

---

## 2. Folder structure delta

```
src/
  openlayers/
    select.ts                                 # NEW — pure OL helpers (createSelect / createTranslate / createDragBox / selectInExtent / highlightStyle)
    storage.ts                                # MOD — subscribe to the feature-event bus instead of OL source events
    draw.ts                                   # MOD — clearAll dispatches map:features-cleared
  events/                                     # NEW — cross-cutting event bus, framework-agnostic
    featureBus.ts                             # dispatchFeatureEvent, onFeatureEvent, FeatureEventName, FeatureEventDetail
  tools/                                      # NEW — one file per Tool definition
    types.ts                                  # Tool, ToolGroup, BuiltTool types
    drawPoint.ts                              # dispatches map:feature-added on drawend
    drawLine.ts
    drawPolygon.ts
    select.ts                                 # single-feature select + translate; dispatches map:feature-changed on translateend
    multiSelect.ts                            # box-select + translate; dispatches map:feature-changed on translateend
    index.ts                                  # exports the default tool registry array
  hooks/
    useTools.ts                               # NEW — builds all tools once, activates one per group
    useSelection.ts                           # NEW — owns the shared Collection<Feature>
    useDraw.ts                                # REMOVED — replaced by tools/draw*.ts + useTools
    usePersistence.ts                         # unchanged
    useMap.ts                                 # unchanged
    useKeyboard.ts                            # unchanged (still wires Escape → cancel-current-tool)
  components/
    map/
      Toolbar/                                # NEW — generic tool toolbar (replaces DrawToolbar)
        Toolbar.tsx
        Toolbar.styles.ts
        index.ts
      DrawToolbar/                            # REMOVED — replaced by Toolbar
    ui/
      ToolButton/
        ToolButton.styles.ts                  # MOD — add $active prop styling
  pages/
    MapPage.tsx                               # MOD — composes useMap + useSelection + useTools, renders <Toolbar>
```

Every component folder still follows the
`ComponentName.tsx` + `ComponentName.styles.ts` + `index.ts`
convention from the refactor doc.

---

## 3. High-Level Design (HLD)

### 3.1 The Tool concept

A **Tool** is a self-describing piece of map functionality:

```ts
type Tool = {
  id: string;                  // "draw.point", "select.single", ...
  label: string;
  icon: ReactNode;
  group: string;               // mutually-exclusive bucket; default "primary"
  build: (ctx: BuildCtx) => BuiltTool;
};

type BuildCtx = {
  map: OLMap;
  vectors: VectorBundle;
  selection: SelectionStore;   // shared Collection<Feature> + helpers
};

type BuiltTool = {
  interactions: Interaction[]; // OL interactions the tool owns
  onActivate?:   () => void;   // called when the tool becomes active
  onDeactivate?: () => void;   // called when another tool replaces it
};
```

Two rules:
1. A tool builds its OL interactions **once** (when the map mounts)
   and adds them to the map with `setActive(false)`.
2. Activation is just toggling `setActive(true/false)` on those
   interactions, plus optional `onActivate`/`onDeactivate` hooks for
   side effects (e.g. clearing the selection on deactivate).

### 3.2 The orchestrator: `useTools`

`useTools(map, vectors, selection, tools)` is the single source of
truth for "which tool is active right now."

```ts
type ToolsApi = {
  active: Record<string, string | null>;          // { primary: "draw.line" | null, ... }
  activate: (id: string | null, group?: string) => void;
};
```

Behavior:
- On map mount, call `tool.build(ctx)` for every tool, add every
  interaction to the map (all inactive), and remember each `BuiltTool`.
- `activate(id)`:
  1. Look up the tool by id, find its group.
  2. If a different tool is currently active in that group, run its
     `onDeactivate` and `setActive(false)` on its interactions.
  3. Run the new tool's `onActivate` and `setActive(true)` on its
     interactions.
  4. Update `active[group] = id`.
- `activate(null, group)` deactivates whatever is active in the group.
- On unmount, remove all interactions and clear refs.

### 3.3 Selection as a separate concern

Selection is no longer trapped inside a "select tool." It's a
standalone hook owning a `Collection<Feature>`:

```ts
type SelectionStore = {
  collection: Collection<Feature>;     // the shared OL collection
  clear: () => void;
  count: () => number;
  // future: add(features), remove(feature), getExtent(), ...
};

const selection = useSelection();      // identity-stable for the lifetime of the page
```

- The Select tool's OL `Select` is constructed with
  `features: selection.collection` so picks land in the shared store.
- The MultiSelect tool's `DragBox` writes into the same collection
  via `selectInExtent(vectors, extent, selection.collection)`.
- The Translate inside both tools is built with
  `features: selection.collection` so dragging operates on the
  current selection regardless of which tool placed it there.
- Future tools — Modify (vertex editing on selected features), Delete
  (`selection.collection.forEach(remove)`), Duplicate, Style — read
  the same collection. Zero new wiring.

This is the critical decoupling: **selection state is independent of
which tool is active**.

### 3.4 Mutual exclusion via groups

Tools live in named **groups**. Only one tool per group can be active
at a time. Two groups are enough today:

| Group       | Members                                                |
|-------------|--------------------------------------------------------|
| `primary`   | `draw.point`, `draw.line`, `draw.polygon`, `select.single`, `select.multi` |

Why one group: req 8.3 says draw / select / multi-select are mutually
exclusive. Putting them in one group makes that the default behavior
(activating any of them auto-deactivates whichever was active).

Why the *concept* of groups exists at all: future features like
"snap" or "measure overlay" should be able to live in their own
group and be active *alongside* draw/select. This is built in from
day one with no extra code today.

### 3.5 No `MapMode`, no `SelectMode`

The old plan had two parallel enums (`MapMode` in `MapPage`,
`SelectMode` in the hook) that translated between each other. Both
are gone. The active state is `useTools().active`, keyed by group.
The "mode" is just the tool id, derived state.

### 3.6 Persistence via the feature-event bus (req 8.1, 8.4 last bullet)

Today `subscribeAutosave` listens directly to OL source events
(`addfeature`). That couples storage to the shape of `VectorBundle`.
For the new architecture we invert the contract: **tools dispatch
`CustomEvent`s on `document`; storage subscribes**.

A tiny module `src/events/featureBus.ts` exports four event names
and two helpers — `dispatchFeatureEvent(name, detail)` and
`onFeatureEvent(name, handler)` (returns cleanup). Event names:

- `map:feature-added`     — drawing fires this on `drawend`.
- `map:feature-changed`   — translate fires this on `translateend`;
                            future Modify will fire it too.
- `map:feature-removed`   — future Delete-selected fires this.
- `map:features-cleared`  — `clearAll` in `openlayers/draw.ts` fires this.

`subscribeAutosave` becomes "save when any of those four events
fires." It no longer imports OL source types and no longer touches
`VectorBundle`'s event topology.

Why a `CustomEvent` bus and not OL source events:

1. **One contract, many publishers.** Storage, telemetry, undo/redo,
   "Unsaved changes" indicator, dirty-state UI, backend sync — all
   listen to the same four event names. Adding a listener never
   touches a tool.
2. **One contract, many subscribers per publisher.** A tool only
   knows "dispatch when something meaningful happens." It doesn't
   know who is listening.
3. **Storage becomes framework-agnostic.** `storage.ts` no longer
   knows `Feature`, `VectorSource`, or `VectorBundle` for autosave.
   Easier to test (jsdom dispatches work without an OL map).
4. **Discoverable contract.** `featureBus.ts` is a single 30-line
   file with a string union — grep-friendly, version-friendly.

Persistence stays in one file. No tool ever imports `localStorage`
or `saveFeatures`. Tools depend only on the bus.

The trade-off is **explicit dispatch**: tools must remember to call
`dispatchFeatureEvent` on every meaningful action. That's one extra
line per tool, in exchange for storage decoupling.

### 3.7 Visual feedback (req 8.4)

OL `Select` accepts a `style` option. Both `select.ts` and
`multiSelect.ts` tools use the same `highlightStyle()` from
`openlayers/select.ts`. When a feature leaves the collection, OL
auto-reverts to the layer's default style — "only selected features
show this styling" (req 8.4) is enforced by the framework.

### 3.8 Edge-case matrix (req 8.6)

| Edge case (req 8.6 bullet)              | Where handled                                                                |
|-----------------------------------------|------------------------------------------------------------------------------|
| Click another feature → replace         | `Select` with `multi: false` does this natively in `select.single`.          |
| Click empty area → clear                | `Select` default behavior; collection cleared, Translate sees empty set.     |
| New click during interaction            | `Select` updates collection; old highlight removed by OL.                    |
| New box in multi-select replaces        | `selectInExtent` clears collection before adding new hits.                   |
| Mode switch (Draw → Select / etc.)      | `useTools.activate` runs prev tool's `onDeactivate` → calls `selection.clear()`. |
| Drag without selection                  | Translate's collection is empty ⇒ no movement.                               |
| Double-click                            | Translate ignores it; we do not register a `dblclick` handler.               |
| Escape                                  | `useKeyboard` calls `useTools.activate(null, "primary")` — generic.          |

---

## 4. Low-Level Design (LLD) — file by file

### 4.1 `src/openlayers/select.ts` (NEW)

Pure OL helpers. No React, no tool concept, no selection store. The
tool definitions in `src/tools/*` compose these.

```ts
export const highlightStyle: () => Style;

export const createSelect: (opts: {
  features: Collection<Feature>;        // the shared selection
  multi: boolean;
  style: StyleLike;
}) => Select;

export const createTranslate: (
  features: Collection<Feature>
) => Translate;

export const createDragBox: (
  onBoxEnd: (extent: Extent) => void
) => DragBox;

export const selectInExtent: (
  vectors: VectorBundle,
  extent: Extent,
  collection: Collection<Feature>
) => void;
```

Implementation notes:

- `createSelect` accepts the shared collection so picks land directly
  in `useSelection`'s store — no event glue needed.
- `selectInExtent` clears the collection first, then calls
  `forEachFeatureIntersectingExtent` on each of the three vector
  sources (req 8.6 multi-select bullet).
- `highlightStyle()` covers points (Circle), lines (Stroke), and
  polygons (Fill + Stroke):

```ts
new Style({
  image: new CircleStyle({
    radius: 7,
    fill: new Fill({ color: "#facc15" }),
    stroke: new Stroke({ color: "#1f1f1f", width: 2 }),
  }),
  stroke: new Stroke({ color: "#facc15", width: 4 }),
  fill: new Fill({ color: "rgba(250, 204, 21, 0.2)" }),
});
```

This module never touches React, never persists anything, never
imports from `tools/` or `hooks/`.

### 4.2 `src/events/featureBus.ts` (NEW)

The framework-agnostic feature event bus. ~30 lines. The single
contract between everything that mutates features and everything
that cares about those mutations.

```ts
export type FeatureEventName =
  | "map:feature-added"
  | "map:feature-changed"
  | "map:feature-removed"
  | "map:features-cleared";

export type FeatureEventDetail = {
  source: "draw" | "translate" | "modify" | "delete" | "clear" | "import";
  ids?: string[];          // affected feature ids (when applicable)
};

export const ALL_FEATURE_EVENTS: FeatureEventName[] = [
  "map:feature-added",
  "map:feature-changed",
  "map:feature-removed",
  "map:features-cleared",
];

export const dispatchFeatureEvent = (
  name: FeatureEventName,
  detail: FeatureEventDetail
): void => {
  document.dispatchEvent(new CustomEvent(name, { detail }));
};

export const onFeatureEvent = (
  name: FeatureEventName,
  handler: (detail: FeatureEventDetail) => void
): (() => void) => {
  const wrapped = (e: Event) => handler((e as CustomEvent).detail);
  document.addEventListener(name, wrapped);
  return () => document.removeEventListener(name, wrapped);
};
```

Notes:
- No imports from `ol/*`, no React. Pure DOM.
- `detail.source` is informational — useful for telemetry,
  undo/redo classification, and debugging ("who fired this?"). Not
  required for storage.
- `ids` is optional because some events (e.g. `map:features-cleared`)
  don't have a meaningful set of ids.
- The cleanup-returning shape of `onFeatureEvent` matches
  `subscribeAutosave`'s existing convention.

### 4.3 `src/openlayers/storage.ts` (MOD)

Subscribe to the bus instead of OL source events. Storage no longer
imports `Feature` or `VectorSource`.

```ts
import { ALL_FEATURE_EVENTS, onFeatureEvent } from "../events/featureBus";

export const subscribeAutosave = (vectors: VectorBundle): (() => void) => {
  const handler = () => saveFeatures(vectors);
  const offs = ALL_FEATURE_EVENTS.map((name) => onFeatureEvent(name, handler));
  return () => offs.forEach((off) => off());
};
```

The function still receives `vectors` because `saveFeatures(vectors)`
needs to enumerate features to serialize — but it no longer
*subscribes* to anything OL-shaped. The trigger and the payload are
fully decoupled.

Result: any code that dispatches one of the four feature events
auto-persists. Translate's `translateend` →
`dispatchFeatureEvent("map:feature-changed", ...)` → `saveFeatures`
runs. Same for a future Delete-selected button, an import flow, etc.

### 4.4 `src/openlayers/draw.ts` (MOD — small)

`clearAll` already calls `clearStorage()` and the three
`source.clear()`s. Add one line so other listeners (e.g. an "Unsaved
changes" indicator) see the clear too:

```ts
import { dispatchFeatureEvent } from "../events/featureBus";

export const clearAll = (vectors: VectorBundle): void => {
  vectors.pointSource.clear();
  vectors.lineSource.clear();
  vectors.polygonSource.clear();
  clearStorage();
  dispatchFeatureEvent("map:features-cleared", { source: "clear" });
};
```

Storage itself doesn't need this dispatch (it called `clearStorage`
directly), but we keep the bus as the single channel so other
subscribers don't miss it.

### 4.5 `src/tools/types.ts` (NEW)

The contract every tool implements. One small file, the only place
the Tool concept is defined.

```ts
import type { ReactNode } from "react";
import type Interaction from "ol/interaction/Interaction";
import type OLMap from "ol/Map";
import type { VectorBundle } from "../openlayers/layers";
import type { SelectionStore } from "../hooks/useSelection";

export type BuildCtx = {
  map: OLMap;
  vectors: VectorBundle;
  selection: SelectionStore;
};

export type BuiltTool = {
  interactions: Interaction[];
  onActivate?:   () => void;
  onDeactivate?: () => void;
};

export type Tool = {
  id: string;
  label: string;
  icon: ReactNode;
  group: string;                 // "primary" by default
  build: (ctx: BuildCtx) => BuiltTool;
};
```

### 4.6 `src/hooks/useSelection.ts` (NEW)

Owns the shared `Collection<Feature>` for the lifetime of the page.
Identity-stable so all tools see the same instance.

```ts
import { useMemo } from "react";
import Collection from "ol/Collection";
import type Feature from "ol/Feature";

export type SelectionStore = {
  collection: Collection<Feature>;
  clear: () => void;
  count: () => number;
};

export const useSelection = (): SelectionStore => {
  return useMemo(() => {
    const collection = new Collection<Feature>();
    return {
      collection,
      clear:  () => collection.clear(),
      count:  () => collection.getLength(),
    };
  }, []);
};
```

`Collection` is an OL class, not React state — mutating it doesn't
re-render React, which is exactly what we want for a hot-path object.
Components that need to react to selection changes (e.g. a "Delete
selected" button that should disable when count is 0) can subscribe
via `collection.on("change:length", …)` in their own `useEffect`.

### 4.7 `src/tools/drawPoint.ts` / `drawLine.ts` / `drawPolygon.ts` (NEW)

One file per draw tool. Each is ~15 lines.

```ts
// src/tools/drawPoint.ts
import { Draw } from "ol/interaction";
import { FaCircle } from "react-icons/fa";
import type { Tool } from "./types";
import { dispatchFeatureEvent } from "../events/featureBus";

export const drawPointTool: Tool = {
  id: "draw.point",
  label: "Draw point",
  icon: <FaCircle style={{ width: 8, height: 8 }} />,
  group: "primary",
  build: ({ vectors }) => {
    const draw = new Draw({ source: vectors.pointSource, type: "Point" });
    draw.setActive(false);

    draw.on("drawend", (e) => {
      const id = String(e.feature.getId() ?? "");
      dispatchFeatureEvent("map:feature-added", {
        source: "draw",
        ids: id ? [id] : [],
      });
    });

    return {
      interactions: [draw],
      onDeactivate: () => draw.abortDrawing(),
    };
  },
};
```

`drawLine.ts` and `drawPolygon.ts` are identical except for `id`,
`icon`, `type`, and `source`. The `onDeactivate` ensures a half-drawn
sketch is discarded when the user switches away (was previously the
job of `useKeyboard`'s Escape handler — kept there too as a backup).
The `drawend` dispatch is the single line that connects the tool to
storage (and any future listener — telemetry, undo, etc.).

### 4.8 `src/tools/select.ts` (NEW)

Single-feature select + translate.

```ts
import { FaMousePointer } from "react-icons/fa";

import { createSelect, createTranslate, highlightStyle } from "../openlayers/select";
import { dispatchFeatureEvent } from "../events/featureBus";
import type { Tool } from "./types";

export const selectTool: Tool = {
  id: "select.single",
  label: "Select feature",
  icon: <FaMousePointer />,
  group: "primary",
  build: ({ selection }) => {
    const select = createSelect({
      features: selection.collection,
      multi: false,
      style: highlightStyle(),
    });
    const translate = createTranslate(selection.collection);

    select.setActive(false);
    translate.setActive(false);

    translate.on("translateend", () => {
      const ids = selection.collection
        .getArray()
        .map((f) => String(f.getId() ?? ""))
        .filter(Boolean);
      dispatchFeatureEvent("map:feature-changed", {
        source: "translate",
        ids,
      });
    });

    return {
      interactions: [select, translate],
      onActivate:   () => { select.setActive(true);  translate.setActive(true); },
      onDeactivate: () => {
        select.setActive(false);
        translate.setActive(false);
        selection.clear();              // req 8.6: mode switch clears selection
      },
    };
  },
};
```

### 4.9 `src/tools/multiSelect.ts` (NEW)

Box-select + translate. Same shape as `select.ts` but adds a
`DragBox`.

```ts
import { FaVectorSquare } from "react-icons/fa";

import {
  createSelect, createTranslate, createDragBox,
  selectInExtent, highlightStyle,
} from "../openlayers/select";
import { dispatchFeatureEvent } from "../events/featureBus";
import type { Tool } from "./types";

export const multiSelectTool: Tool = {
  id: "select.multi",
  label: "Multi-select",
  icon: <FaVectorSquare />,
  group: "primary",
  build: ({ vectors, selection }) => {
    const select = createSelect({
      features: selection.collection,
      multi: true,
      style: highlightStyle(),
    });
    const translate = createTranslate(selection.collection);
    const dragBox = createDragBox((extent) =>
      selectInExtent(vectors, extent, selection.collection)
    );

    [select, translate, dragBox].forEach((i) => i.setActive(false));

    translate.on("translateend", () => {
      const ids = selection.collection
        .getArray()
        .map((f) => String(f.getId() ?? ""))
        .filter(Boolean);
      dispatchFeatureEvent("map:feature-changed", {
        source: "translate",
        ids,
      });
    });

    return {
      interactions: [select, translate, dragBox],
      onActivate:   () => [select, translate, dragBox].forEach((i) => i.setActive(true)),
      onDeactivate: () => {
        [select, translate, dragBox].forEach((i) => i.setActive(false));
        selection.clear();
      },
    };
  },
};
```

### 4.10 `src/tools/index.ts` (NEW)

The default tool registry — the one place adding a tool means editing
this file.

```ts
import { drawPointTool }   from "./drawPoint";
import { drawLineTool }    from "./drawLine";
import { drawPolygonTool } from "./drawPolygon";
import { selectTool }      from "./select";
import { multiSelectTool } from "./multiSelect";

export const defaultTools = [
  drawPointTool,
  drawLineTool,
  drawPolygonTool,
  selectTool,
  multiSelectTool,
];

export type { Tool, BuildCtx, BuiltTool } from "./types";
```

### 4.11 `src/hooks/useTools.ts` (NEW)

The orchestrator. ~50 lines. Builds every tool once when the map and
selection are ready, then handles activation per group.

```ts
import { useCallback, useEffect, useRef, useState } from "react";
import type OLMap from "ol/Map";

import type { VectorBundle } from "../openlayers/layers";
import type { SelectionStore } from "./useSelection";
import type { BuiltTool, Tool } from "../tools/types";

type ToolsApi = {
  active: Record<string, string | null>;
  activate: (id: string | null, group?: string) => void;
};

export const useTools = (
  map: OLMap | undefined,
  vectors: VectorBundle | undefined,
  selection: SelectionStore,
  tools: Tool[]
): ToolsApi => {
  const builtRef = useRef<Map<string, BuiltTool>>(new Map());
  const toolByIdRef = useRef<Map<string, Tool>>(new Map());
  const [active, setActive] = useState<Record<string, string | null>>({});

  useEffect(() => {
    if (!map || !vectors) return;

    tools.forEach((tool) => {
      const built = tool.build({ map, vectors, selection });
      built.interactions.forEach((i) => map.addInteraction(i));
      builtRef.current.set(tool.id, built);
      toolByIdRef.current.set(tool.id, tool);
    });

    return () => {
      builtRef.current.forEach((built) =>
        built.interactions.forEach((i) => map.removeInteraction(i))
      );
      builtRef.current.clear();
      toolByIdRef.current.clear();
    };
  }, [map, vectors, selection, tools]);

  const activate = useCallback((id: string | null, group?: string) => {
    setActive((prev) => {
      const targetGroup = group ?? toolByIdRef.current.get(id ?? "")?.group;
      if (!targetGroup) return prev;

      const prevId = prev[targetGroup] ?? null;
      if (prevId === id) return prev;

      if (prevId) {
        const b = builtRef.current.get(prevId);
        b?.interactions.forEach((i) => i.setActive(false));
        b?.onDeactivate?.();
      }
      if (id) {
        const b = builtRef.current.get(id);
        b?.interactions.forEach((i) => i.setActive(true));
        b?.onActivate?.();
      }
      return { ...prev, [targetGroup]: id };
    });
  }, []);

  return { active, activate };
};
```

Notes:
- Tools are built **once per map mount**, not per activation. No
  recreate, no re-add.
- `activate(null, "primary")` deactivates whatever is in the primary
  group — used by `useKeyboard` for Escape.
- Adding a new tool means appending to `defaultTools`. `useTools`
  doesn't change.

### 4.12 `src/hooks/useKeyboard.ts` (MOD — small)

Today it takes `onEscape: () => void` and the page passes
`draw.abort`. We change the call site to pass a generic
"deactivate primary tool":

```ts
useKeyboard(bundle?.map, bundle?.dragPan, () => toolsApi.activate(null, "primary"));
```

The hook itself is unchanged.

### 4.13 `src/components/map/Toolbar/` (NEW — replaces DrawToolbar)

Generic, data-driven, group-scoped toolbar.

`Toolbar.tsx`:

```tsx
import type { ReactElement } from "react";
import type { Tool } from "../../../tools/types";

import ToolButton from "../../ui/ToolButton";
import { Wrapper } from "./Toolbar.styles";

type Props = {
  tools: Tool[];
  activeId: string | null;
  onActivate: (id: string | null) => void;
};

const Toolbar = ({ tools, activeId, onActivate }: Props): ReactElement => (
  <Wrapper>
    {tools.map((t) => (
      <ToolButton
        key={t.id}
        $active={activeId === t.id}
        aria-label={t.label}
        data-tooltip={t.label}
        onClick={() => onActivate(activeId === t.id ? null : t.id)}
      >
        {t.icon}
      </ToolButton>
    ))}
  </Wrapper>
);

export default Toolbar;
```

Click semantics: clicking the active tool deactivates it (idle).
Clicking a different tool switches to it.

`Toolbar.styles.ts`: same `Wrapper` shape as the old
`DrawToolbar.styles.ts`. Page can render multiple `<Toolbar>`s with
different `top` offsets if it wants visual separation between groups.

`index.ts`: barrel re-export.

### 4.14 `src/components/ui/ToolButton/ToolButton.styles.ts` (MOD)

Add an `$active` transient prop (styled-components transient props
start with `$` so they're not forwarded to the DOM):

```ts
export const ToolButtonBase = styled.button<{ $active?: boolean }>`
  /* ...existing rules... */
  background: ${(p) => (p.$active ? "#facc15" : "#1f1f1f")};
  color: ${(p) => (p.$active ? "#1f1f1f" : "#fff")};

  &:hover {
    background: ${(p) => (p.$active ? "#eab308" : "#2a2a2a")};
  }
`;
```

Everything else (`width`, `height`, the tooltip pseudo-element, etc.)
is unchanged.

### 4.15 `src/pages/MapPage.tsx` (MOD)

Becomes shorter and more declarative. No `MapMode`, no
mode-translation effect, no per-toolbar JSX.

```tsx
const MapPage = (): ReactElement => {
  const targetRef = useRef<HTMLDivElement | null>(null);

  const bundle    = useMap(targetRef);
  usePersistence(bundle?.vectors);
  const selection = useSelection();
  const toolsApi  = useTools(bundle?.map, bundle?.vectors, selection, defaultTools);
  useKeyboard(bundle?.map, bundle?.dragPan, () =>
    toolsApi.activate(null, "primary")
  );

  const primaryTools = defaultTools.filter((t) => t.group === "primary");

  return (
    <MapView ref={targetRef}>
      <ZoomControls
        onZoomIn={()  => bundle && zoomBy(bundle.map, 1)}
        onZoomOut={() => bundle && zoomBy(bundle.map, -1)}
        onClear={()   => bundle && clearAll(bundle.vectors)}
      />
      <Toolbar
        tools={primaryTools}
        activeId={toolsApi.active.primary ?? null}
        onActivate={(id) => toolsApi.activate(id, "primary")}
      />
      <BasemapSwitcher
        onChange={(w) => bundle && setBasemap(bundle.osm, bundle.satellite, w)}
      />
    </MapView>
  );
};
```

Note that `clearAll` now lives standalone in `openlayers/draw.ts`
(it already does today) and is called directly from the page; the
old `useDraw.clear` indirection is gone.

### 4.16 Removed: `src/hooks/useDraw.ts`, `src/components/map/DrawToolbar/`

These no longer exist. `useDraw`'s responsibilities are split:
- "Build a Draw interaction" → `tools/draw*.ts`.
- "Activate / deactivate" → `useTools`.
- "Clear all features" → direct call to `clearAll` from `openlayers/draw.ts`.

`DrawToolbar` is replaced by the generic `Toolbar`.

---

## 5. Step-by-step execution plan

Each step keeps the app building (`tsc --noEmit` and `react-scripts
build` clean) and is independently testable in the browser.

1. **`events/featureBus.ts`.** Add the four event names, the
   `dispatchFeatureEvent` / `onFeatureEvent` helpers. No callers
   yet — pure compile.
2. **`storage.ts` migration to the bus.** Replace the OL source
   subscription with `onFeatureEvent` over `ALL_FEATURE_EVENTS`. At
   this point autosave on draw will stop working temporarily — that
   is fixed in step 6 when `drawPoint.ts` starts dispatching.
   (Alternative: keep the old `addfeature` subscription in parallel
   for one commit, then remove it once tools dispatch.)
3. **`openlayers/draw.ts` mod.** Add the
   `dispatchFeatureEvent("map:features-cleared", …)` line to
   `clearAll`. Verify the existing Clear button still works
   end-to-end (clear + storage).
4. **`openlayers/select.ts`.** Pure OL helpers, plus `highlightStyle`.
   No callers yet — verify it compiles.
5. **`hooks/useSelection.ts`.** Smallest possible hook returning a
   `Collection<Feature>` and a `clear`.
6. **`tools/types.ts`.** Define `Tool`, `BuildCtx`, `BuiltTool`.
7. **`hooks/useTools.ts`.** Implement build-once-on-mount and
   activate-by-group. Test with an empty `tools` array — should
   no-op cleanly.
8. **`tools/drawPoint.ts`, `drawLine.ts`, `drawPolygon.ts`.** Migrate
   the existing draw behavior into three Tool definitions, each
   dispatching `map:feature-added` on `drawend`. Wire them through a
   temporary `<Toolbar>` in `MapPage` so drawing — and autosave —
   keep working.
9. **Generic `Toolbar` component.** Replace usages of `DrawToolbar`
   with `<Toolbar tools={primaryTools} ... />`.
10. **Delete `useDraw.ts` and `DrawToolbar/`.** Update imports. Build
    should still be green; drawing should still work.
11. **`tools/select.ts`.** Add the single-feature select + translate
    tool, dispatching `map:feature-changed` on `translateend`.
    Manually test: pick, drag, drop persists across reload; click
    empty area clears.
12. **`tools/multiSelect.ts`.** Add the box select + translate tool,
    same dispatch wiring. Manually test: drag a box over mixed
    types, drag the group, relative positions preserved, drop
    persists across reload.
13. **`ToolButton` `$active` styling.** Verify active tool is
    visually highlighted in the toolbar.
14. **`useKeyboard` rewire.** Pass
    `() => toolsApi.activate(null, "primary")` as `onEscape`.
15. **Verification pass.** `tsc --noEmit`, `react-scripts build`, and
    a manual click-through of every req 8.6 edge case (table in §3.8).

Order rationale: persistence and pure helpers first (no behavior
change visible). Then orchestrator and types. Then migrate Draw to
prove the registry works. Then layer Translate on top.

---

## 6. Architecture (post-feature)

```mermaid
flowchart TD
  App[App.tsx] --> MapPage
  MapPage --> useMap
  MapPage --> usePersistence
  MapPage --> useSelection
  MapPage --> useTools
  MapPage --> useKeyboard
  MapPage --> MapView
  MapPage --> ZoomControls
  MapPage --> Toolbar
  MapPage --> BasemapSwitcher

  Toolbar --> ToolButton

  useTools --> toolsRegistry["tools/index.ts"]
  toolsRegistry --> drawPoint["tools/drawPoint.ts"]
  toolsRegistry --> drawLine["tools/drawLine.ts"]
  toolsRegistry --> drawPolygon["tools/drawPolygon.ts"]
  toolsRegistry --> selectTool["tools/select.ts"]
  toolsRegistry --> multiSelectTool["tools/multiSelect.ts"]

  selectTool --> selectTs["openlayers/select.ts"]
  multiSelectTool --> selectTs
  drawPoint --> drawTs["openlayers/draw.ts"]
  drawLine --> drawTs
  drawPolygon --> drawTs

  drawPoint -. "dispatch map:feature-added" .-> bus["events/featureBus.ts"]
  drawLine -. "dispatch map:feature-added" .-> bus
  drawPolygon -. "dispatch map:feature-added" .-> bus
  selectTool -. "dispatch map:feature-changed" .-> bus
  multiSelectTool -. "dispatch map:feature-changed" .-> bus
  drawTs -. "dispatch map:features-cleared" .-> bus
  bus -. "subscribe" .-> storageTs["openlayers/storage.ts"]

  useMap --> mapTs["openlayers/map.ts"]
  useMap --> layersTs["openlayers/layers.ts"]
  usePersistence --> storageTs
  useKeyboard --> keyboardTs["openlayers/keyboard.ts"]
  storageTs --> geojsonTs["openlayers/geojson.ts"]
  geojsonTs --> downloadUtil["utils/download.ts"]
  layersTs --> constantsTs["openlayers/constants.ts"]
  mapTs --> constantsTs
  keyboardTs --> constantsTs
```

Key shape change vs. the post-refactor diagram:
- `MapPage` no longer hand-wires hook ↔ toolbar pairs. It only
  composes `useTools` with the registry and renders one generic
  `<Toolbar>`.
- All draw/select/translate logic flows through `tools/*` files. Each
  is a single file owning one capability.
- A new `events/featureBus.ts` sits between tools (publishers) and
  storage (subscriber). The dotted arrows in the diagram show the
  event-bus direction — it is the only path from a tool to storage.
- `openlayers/*` stays a flat set of pure helpers — no new layer.

---

## 7. Best practices applied

- **Interactions are independent of mode.** Every tool's OL
  interactions are built once with `setActive(false)` and only
  toggled. There is no "recreate on mode switch" anywhere.
- **One source of truth for activation.** `useTools.active` is the
  only state describing which tool is on. No parallel enums in the
  page or in hooks.
- **Open/closed for new tools.** Adding Modify, Delete, Snap,
  Measure, etc. is one new file in `tools/` plus one line in
  `tools/index.ts`. `useTools`, `Toolbar`, and `MapPage` don't
  change.
- **Selection is a separate concern.** `useSelection` owns the
  shared collection; tools read and write it but don't own it. Every
  future "do something to the current selection" feature wires in
  for free.
- **Centralize I/O.** Persistence stays in `storage.ts`. No tool
  imports `localStorage` or `saveFeatures`. Tools dispatch
  `map:feature-*` events; storage subscribes.
- **Single contract for "something changed."** `events/featureBus.ts`
  is the one place every publisher and every subscriber agrees on.
  Adding a new listener (telemetry, undo/redo, dirty-state UI, sync)
  never touches a tool or `storage.ts`.
- **Framework does the heavy lifting.** OL `Select` handles
  click-to-replace, click-to-clear, and automatic style revert on
  deselect. We don't reimplement those.
- **Mutual exclusion via groups.** Putting all current tools in the
  `primary` group makes req 8.3 the default; future non-exclusive
  tools (snap, measure overlay) can declare a different group with
  zero changes to `useTools`.
- **Per-component folder.** `Toolbar/` follows the
  `ComponentName.tsx` + `ComponentName.styles.ts` + `index.ts`
  convention from the refactor doc.

---

## 8. Why each change (learning notes)

- **Tool registry instead of hand-wired hooks.** With one feature
  (Draw) you can hand-wire. At three features (Draw, Select, Modify)
  you start scattering activation logic across hooks and pages. The
  registry centralizes it once and lets feature work be additive.
- **Build interactions once; toggle with `setActive`.** The previous
  plan's "recreate `Select` on every mode change" throws away
  listeners and triggers OL's internal teardown each time. OL is
  designed for `setActive`. Cheaper, simpler, fewer footguns.
- **`useSelection` outside any tool.** If selection lived inside the
  Select tool, then "Delete selected" or "Modify selected vertices"
  would have to either reach into the Select tool or duplicate the
  collection. Hoisting it once removes both options.
- **CustomEvent bus instead of OL source events.** Subscribing
  storage to `addfeature`/`changefeature` works, but it ties storage
  to OL's event topology and to the `VectorBundle` shape. With a
  `document` `CustomEvent` bus, `storage.ts` knows nothing about OL,
  and *anyone* can publish (a Cypress test, a future import flow, a
  background sync) or subscribe (telemetry, undo/redo, dirty-state
  UI). Cost: one explicit `dispatchFeatureEvent` line per meaningful
  action in each tool. Benefit: one contract for the whole app.
- **Generic `<Toolbar>` instead of one component per group.** A
  toolbar is a pure projection of "list of tools + which is active."
  Hand-crafting one component per group means each group's button
  layout, active styling, click-to-toggle behavior is implemented N
  times and can drift. One generic component, N props.
- **Groups instead of a single mutex.** "Mutually exclusive" is a
  property of a *bucket* of tools, not the whole app. Encoding the
  bucket explicitly lets future non-exclusive tools coexist
  (e.g. "snap" toggle that's on regardless of draw vs select) with
  no architecture change.
- **`onActivate` / `onDeactivate` per tool.** Each tool encapsulates
  its own side effects (clear selection, abort sketch, etc.). The
  orchestrator doesn't need to know what each tool needs to clean
  up — it just calls the lifecycle hook. Pure separation of concerns.
- **No `MapMode` enum.** Modes are derived data:
  `mode === useTools.active.primary`. Two enums in two files for
  one concept was duplication; the registry makes the id itself the
  identity.
- **Removing `useDraw`.** It was a mode-aware wrapper. With the
  registry, mode awareness moves up into `useTools` (which is
  generic) and the Draw-specific pieces collapse into three tiny
  tool files. Net code size goes down despite the new abstraction.

---

## 9. Out of scope (but enabled by this design)

These are explicitly *not* implemented now, but the registry makes
each one a one-file addition:

- **Modify tool** — `tools/modify.ts` builds an OL `Modify` over
  `selection.collection` and dispatches `map:feature-changed` on
  `modifyend`. Storage persists automatically.
- **Delete-selected button** — a non-tool UI button that removes the
  features in `selection.collection` from their sources and
  dispatches `map:feature-removed`. Storage persists automatically.
- **Duplicate-selected**, **Snap**, **Measure**, **Buffer** — same
  pattern: one tool file, one icon, optional new group if it should
  coexist with primary tools. Mutations dispatch the relevant bus
  event.
- **Freehand lasso selection** — a `tools/freehandSelect.ts` using
  `Draw({ type: "Polygon", freehand: true })` whose `drawend` calls
  `selectInExtent(...)` on the sketched polygon's extent (or uses
  `intersectsCoordinate` for a true lasso).
- **Undo / redo for moves** — a small `useHistory` hook listens to
  `map:feature-changed` (and the others) on the bus, snapshots, and
  exposes `undo`/`redo`. No tool changes needed.
- **Dirty-state / "Unsaved changes" indicator** — a component
  subscribes to all four bus events and toggles a flag. No tool
  changes needed.
- **Telemetry** — a single subscriber on the bus logs every mutation
  with `detail.source`. No tool changes needed.
