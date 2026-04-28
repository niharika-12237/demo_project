# Implementation Plan: React Map App Refactor

This document is the actionable implementation plan for the goals in
[requirement.md](./requirement.md). It describes the target architecture,
the per-component folder convention, file-level responsibilities, and the
small steps used to refactor the original ~460-line component.

The pre-refactor codebase put OpenLayers map setup, all vector/tile layers,
draw interactions, keyboard handling, localStorage persistence, GeoJSON
export, and every styled-component in a single component file. The refactor
breaks it into small, focused modules organized by responsibility and gives
every React component its own colocated styles file.

---

## 1. Context (starting state)

- Single monolithic component (`src/components/Map.tsx`, ~460 lines) handled
  OL map init, layers, draw interactions, keyboard handling, localStorage
  persistence, GeoJSON export, and all styled-components.
- `src/App.tsx` rendered the map component directly; there was no page or
  route layer.
- Stack: React 19, TypeScript, OpenLayers 10, styled-components 6,
  react-icons. CRA scripts.
- Bugs and smells fixed by the refactor:
  - Filename casing `mAP.TSX` vs the import path `./components/Map`.
  - `useMemo` used to construct OL layers/sources, which are side-effectful
    objects. `useMemo` is not a stability guarantee and shouldn't be used
    for object creation that needs lifecycle management.
  - Arrow-key handler mutated the view center even when the pressed key was
    `Escape` or `Ctrl+P`.
  - An `isLoading` flag was needed to suppress autosave during initial
    hydration — symptom of subscribing to `addfeature` before loading.
  - Commented-out fit-extent block left in the file.
  - Stray `console.log` statements.

---

## 2. Final folder structure

```
src/
  map/                                        # OpenLayers logic — plain functions, no React
    constants.ts                              # default center, zoom, pan step, projections, storage key, tile URLs
    layers.ts                                 # createOsmLayer, createSatelliteLayer, createVectorLayers
    map.ts                                    # createMap, setBasemap, zoomBy, BasemapId
    draw.ts                                   # createDraw, removeDraw, clearAll, DrawType
    storage.ts                                # loadFeatures, saveFeatures, clearStorage, subscribeAutosave
    geojson.ts                                # featuresToGeoJson, parseGeoJsonFeatures, downloadGeoJson
    keyboard.ts                               # attachKeyboardControls (returns cleanup)
  hooks/                                      # Small React lifecycle wrappers around map/* functions
    useMap.ts                                 # creates and tears down OL map + layers
    useDraw.ts                                # owns the active Draw ref; exposes start/clear/abort
    usePersistence.ts                         # hydrates then subscribes autosave
    useKeyboard.ts                            # wires keyboard shortcuts
  utils/                                      # Generic, framework-free helpers
    download.ts                               # downloadJson(data, filename)
  components/
    ui/                                       # Shared, reusable styled primitives
      ToolButton/
        ToolButton.tsx
        ToolButton.styles.ts
        index.ts
      ToolGroup/
        ToolGroup.tsx
        ToolGroup.styles.ts
        index.ts
    map/                                      # Map-feature React components
      MapView/
        MapView.tsx                           # forwardRef shell that holds the OL target div
        MapView.styles.ts                     # Layout + MapContainer
        index.ts
      ZoomControls/
        ZoomControls.tsx
        ZoomControls.styles.ts
        index.ts
      DrawToolbar/
        DrawToolbar.tsx
        DrawToolbar.styles.ts
        index.ts
      BasemapSwitcher/
        BasemapSwitcher.tsx
        BasemapSwitcher.styles.ts
        index.ts
  pages/
    MapPage.tsx                               # composes the four hooks + presentational components
  styles/
    GlobalStyles.ts                           # only truly global resets
  App.tsx
  index.tsx
```

`services/` is intentionally omitted — the requirement marks it "only if
needed" and the app has no remote I/O.

### Per-component folder convention

Every React component lives in its own folder with three files:

- `ComponentName.tsx` — the React component (JSX, props, behavior). It
  imports its styles from the `.styles.ts` sibling.
- `ComponentName.styles.ts` — every `styled.*` definition for that
  component. Lives next to the component, not in `src/styles/`.
- `index.ts` — barrel re-export so callers can write
  `import X from '.../ComponentName'` without naming the inner file.

The shared `src/styles/` folder is reserved for `GlobalStyles.ts` (resets
only). Component-scoped styles never go there.

---

## 3. File-level responsibilities

### `map/` — OpenLayers logic as plain functions

- **`map/constants.ts`** — Plain exported values: `DEFAULT_CENTER`,
  `DEFAULT_ZOOM`, `PAN_STEP`, `DATA_PROJECTION`, `FEATURE_PROJECTION`,
  `STORAGE_KEY`, `OSM_URL`, `TOPO_URL`. Single source of truth for magic
  numbers and strings.
- **`map/layers.ts`** — Factory functions: `createOsmLayer()`,
  `createSatelliteLayer()`, `createVectorLayers()`. The last returns a
  `VectorBundle` containing the three sources, the three layers, and a flat
  `layers` array. Called once per map mount.
- **`map/map.ts`** — `createMap(target, layers): { map, dragPan }` builds
  the `OLMap` with `View`, default interactions minus the built-in
  `DragPan`, and attaches a controllable `DragPan`. Also exports
  `setBasemap(osm, satellite, which)` and `zoomBy(map, delta)`.
- **`map/draw.ts`** — Stateless. `createDraw(vectors, type, onDrawEnd)`
  returns an OL `Draw`. `removeDraw(map, draw)` removes it.
  `clearAll(vectors)` empties sources and storage. The active-draw
  lifetime is owned by `useDraw`, not by the module.
- **`map/storage.ts`** — `saveFeatures`, `loadFeatures`, `clearStorage`,
  `subscribeAutosave(vectors)` (returns a cleanup that detaches every
  listener). Single point of contact with `localStorage`.
- **`map/geojson.ts`** — `featuresToGeoJson` and `parseGeoJsonFeatures`
  wrap `new GeoJSON()` with the configured projections.
  `downloadGeoJson(vectors)` delegates the Blob/anchor mechanics to
  `utils/download.ts`.
- **`map/keyboard.ts`** — `attachKeyboardControls(map, dragPan, onEscape)`
  attaches one `keydown` listener (Escape, arrow pan, Ctrl+P) and returns
  a cleanup. Takes `onEscape` as a callback so it doesn't import from
  `map/draw.ts`.

### `hooks/` — small React lifecycle wrappers

Each hook is ~10–20 lines and wraps exactly one effect. They never
reimplement OL logic — they call functions in `map/`.

- **`hooks/useMap.ts`** — `useMap(targetRef): MapBundle | null`. Creates
  layers and the `OLMap` on mount. Returns
  `{ map, dragPan, vectors, osm, satellite }` once ready, `null` before.
  On unmount calls `map.setTarget(undefined)`.
- **`hooks/usePersistence.ts`** — `usePersistence(vectors)`. When
  `vectors` becomes available: `loadFeatures(vectors)` first, then
  `subscribeAutosave(vectors)`. Hydrate-before-subscribe order removes
  the need for the original `isLoading` boolean.
- **`hooks/useDraw.ts`** — `useDraw(map, vectors): { start, clear, abort }`.
  Holds the active `Draw` in a `useRef`. `start(type)` removes any
  previous draw, calls `createDraw`, and adds it. `clear()` calls
  `clearAll`. `abort()` calls `draw.abortDrawing()`. Unmount cleanup
  removes any leftover interaction.
- **`hooks/useKeyboard.ts`** — `useKeyboard(map, dragPan, onEscape)`. Calls
  `attachKeyboardControls` once `map` and `dragPan` are available; the
  page passes `draw.abort` as `onEscape`.

### `utils/`

- **`utils/download.ts`** — `downloadJson(data, filename)`. Generic, no
  OL, no React. Reusable by any future export feature.

### `components/ui/` — shared styled primitives

- **`ToolButton/`** — the dark, square icon button with the hover tooltip.
  `ToolButton.tsx` re-exports the styled component from
  `ToolButton.styles.ts` so consumers import a single name.
- **`ToolGroup/`** — the rounded-corner positioned column that wraps
  groups of `ToolButton`s. Used as a styled base by `ZoomControls.styles`
  and `DrawToolbar.styles`.

### `components/map/` — map-feature React components

All four files are short and contain no `ol/*` imports.

- **`MapView/`** — full-screen shell.
  `MapView.styles.ts` holds the `Layout` and `MapContainer` styled wrappers.
  `MapView.tsx` is a `forwardRef` component whose ref is the DOM node OL
  mounts into. Children render absolutely-positioned controls layered
  over the map.
- **`ZoomControls/`** — `{ onZoomIn, onZoomOut, onClear }`. Styles file
  positions the wrapper at top-left.
- **`DrawToolbar/`** — `{ onDraw(type), onExport }`. Styles file
  positions below the zoom controls.
- **`BasemapSwitcher/`** — `{ onChange(BasemapId) }`. Styles file owns
  both the rounded-pill `Wrapper` and the `Pill` button.

### `pages/MapPage.tsx`

The composition layer. Owns the target ref, calls the four hooks, and
wires each toolbar callback to the right `map/*` function or hook
controller. No `useEffect`, no `ctxRef`, no styled-components — they all
live with their owning component.

```tsx
const MapPage = (): ReactElement => {
  const targetRef = useRef<HTMLDivElement | null>(null);

  const bundle = useMap(targetRef);
  usePersistence(bundle?.vectors);
  const draw = useDraw(bundle?.map, bundle?.vectors);
  useKeyboard(bundle?.map, bundle?.dragPan, draw.abort);

  return (
    <MapView ref={targetRef}>
      <ZoomControls
        onZoomIn={() => bundle && zoomBy(bundle.map, 1)}
        onZoomOut={() => bundle && zoomBy(bundle.map, -1)}
        onClear={draw.clear}
      />
      <DrawToolbar
        onDraw={draw.start}
        onExport={() => bundle && downloadGeoJson(bundle.vectors)}
      />
      <BasemapSwitcher
        onChange={(w) => bundle && setBasemap(bundle.osm, bundle.satellite, w)}
      />
    </MapView>
  );
};
```

---

## 4. Refactor strategy

1. **Bottom-up extraction.** Pull leaf concerns first (constants, types,
   styled primitives), then stateless `map/*` functions, then the React
   hooks, then compose into the page. Each step is independently testable
   and the app keeps building between steps.
2. **Plain functions, not classes, for OL logic.** A function like
   `createMap(target, layers)` is easy to read and test, doesn't pull in
   React's rules-of-hooks, and keeps OL out of the React tree.
3. **Replace `useMemo` for side-effects with one-time factory calls.** The
   factories in `map/layers.ts` are called once per mount inside `useMap`,
   which makes the lifecycle obvious.
4. **Decompose the giant init effect into focused hooks.** The single
   `useEffect` is replaced by `useMap`, `usePersistence`, `useDraw`, and
   `useKeyboard`. Each hook owns one subscription and one cleanup.
5. **Hydrate before subscribing.** `loadFeatures(vectors)` runs before
   `subscribeAutosave(vectors)`, eliminating the original `isLoading`
   boolean and the redundant save-on-load.
6. **Stateless `map/draw.ts`.** Module-level `let activeDraw` was a hidden
   singleton. The active draw now lives in `useDraw`'s `useRef`.
7. **Centralize I/O.** `localStorage` lives only in `map/storage.ts`. The
   Blob/anchor download lives only in `utils/download.ts`.
8. **Colocate component styles.** Each component's `styled.*` definitions
   live in a `.styles.ts` sibling. The shared `src/styles/` folder is
   reserved for global resets only.
9. **Naming and casing.** Components are PascalCase, hooks are `useXxx`,
   filenames match exports, every component folder mirrors the component
   name and exports a default.
10. **Quality pass.** Commented-out fit-extent block and stray
    `console.log`s removed. JSDoc on every hook and on the non-obvious
    `map/*` functions.

---

## 5. Step-by-step execution plan

Each step keeps the app building (`tsc --noEmit` and `react-scripts build`
clean).

1. Rename `src/components/mAP.TSX` to `src/components/Map.tsx`.
2. Create `map/constants.ts`. Pull magic numbers and strings out of the
   monolith and import them back.
3. Create `map/layers.ts` (factory functions, no `useMemo`).
4. Create `map/map.ts` (`createMap`, `setBasemap`, `zoomBy`).
5. Create `map/storage.ts` — hydrate before subscribing; remove the
   `isLoading` flag.
6. Create `map/geojson.ts`.
7. Create `map/draw.ts` (stateless `createDraw`, `removeDraw`,
   `clearAll`).
8. Create `map/keyboard.ts`. Fix the Escape/arrow bug. Accept an optional
   `onEscape` callback.
9. Create `utils/download.ts`; switch `map/geojson.ts` to use it.
10. Create `components/ui/ToolButton/` and `components/ui/ToolGroup/`,
    each with the per-component folder layout
    (`ComponentName.tsx`, `ComponentName.styles.ts`, `index.ts`).
11. Create `components/map/MapView/` — the styled shell with a forwarded
    ref for the OL target div.
12. Create `components/map/ZoomControls/`,
    `components/map/DrawToolbar/`, `components/map/BasemapSwitcher/` with
    the same per-component folder layout. Each takes callbacks via props.
13. Create `hooks/useMap.ts`.
14. Create `hooks/usePersistence.ts`.
15. Create `hooks/useDraw.ts`.
16. Create `hooks/useKeyboard.ts`.
17. Create `pages/MapPage.tsx` composing the four hooks and rendering
    `MapView` plus the controls. Update `App.tsx` to import from
    `./pages/MapPage`. Delete the old monolith.
18. Final verification: `tsc --noEmit`, `react-scripts build`, manual
    click through every feature (pan, zoom, draw point/line/polygon,
    basemap switch, Escape mid-draw, Ctrl+P, reload persistence,
    export).

---

## 6. Best practices applied

- **Separation of concerns.** Presentational components, hooks for React
  lifecycle, plain functions for OL logic, generic helpers in `utils/`.
  No component touches `localStorage`, `new GeoJSON()`, or `new OLMap()`
  directly.
- **Colocated styles.** Reading a component and its styles side-by-side
  is faster than jumping to a global stylesheet, and a component is
  trivially deletable — when the folder goes, its styles go with it.
- **Hooks rules.** Stable identities via `useCallback`; never use
  `useMemo` for side-effectful object creation; cleanup returned from
  every effect.
- **Type safety.** No `any`. OpenLayers' broad `GeometryType` is narrowed
  to a project-specific `DrawType` union.
- **Constants over magic values.** `PAN_STEP`, projection strings, the
  storage key, and the tile URLs all named in `map/constants.ts`.
- **Naming.** PascalCase for components and component folders, `useXxx`
  for hooks, camelCase for functions and utils, files match exports.
- **Testable surface.** `map/*` functions and `utils/*` are pure and
  unit testable. Hooks can be tested with React Testing Library
  renderers.

---

## 7. Architecture

```mermaid
flowchart TD
  App[App.tsx] --> MapPage
  MapPage --> useMap
  MapPage --> usePersistence
  MapPage --> useDraw
  MapPage --> useKeyboard
  MapPage --> MapView
  MapPage --> ZoomControls
  MapPage --> DrawToolbar
  MapPage --> BasemapSwitcher
  ZoomControls --> ToolGroup
  ZoomControls --> ToolButton
  DrawToolbar --> ToolGroup
  DrawToolbar --> ToolButton
  useMap --> mapTs[map/map.ts]
  useMap --> layersTs[map/layers.ts]
  usePersistence --> storageTs[map/storage.ts]
  useDraw --> drawTs[map/draw.ts]
  useDraw --> storageTs
  useKeyboard --> keyboardTs[map/keyboard.ts]
  storageTs --> geojsonTs[map/geojson.ts]
  geojsonTs --> downloadUtil[utils/download.ts]
  layersTs --> constantsTs[map/constants.ts]
  mapTs --> constantsTs
  keyboardTs --> constantsTs
```

React flows top-down on the left. OpenLayers logic is a flat set of
function modules in `src/map/`. `utils/` is framework-free. No file in
`components/` or `pages/` imports from `ol/*` — only files in `src/map/`
do.

---

## 8. Why each change (learning notes)

- **Per-component folders with colocated styles.** Each component is its
  own deletable unit: removing `components/map/ZoomControls/` removes its
  styles too. Names are explicit (`ZoomControls.tsx` instead of
  `index.tsx`) so editor tabs and stack traces stay readable; the
  `index.ts` barrel only exists to give consumers a clean import.
- **`components/ui/` for shared primitives, `components/map/` for feature
  components.** Keeps the dependency direction one-way: `map/`
  components depend on `ui/`, never the other way. New shared primitives
  go under `ui/`; new map controls go under `components/map/`.
- **`MapView` as a `forwardRef` shell.** The `Layout` and `MapContainer`
  styled wrappers used to live inline in the page. Pulling them into
  `MapView` lets the page focus on composition (hooks + controls) while
  still letting the page own the ref OL mounts into.
- **Plain functions in `src/map/`, hooks in `hooks/`.** Keeps OL out of
  the React tree. The hooks call into `map/*` and own only the React
  lifecycle glue, so each hook stays around 10–20 lines.
- **No `services/`.** The app reads/writes `localStorage` from one place
  (`map/storage.ts`) and writes a Blob from one place
  (`utils/download.ts`). A services layer would be indirection without
  benefit.
- **`useRef` in `useDraw` instead of module-level `let activeDraw`.**
  Module state is a hidden singleton. A ref scoped to the hook makes
  the lifetime obvious and matches React semantics.
- **Hydrate before subscribing.** Attaching `addfeature` listeners
  before loading saved data triggered a redundant save per loaded
  feature; the original code papered over this with an `isLoading`
  boolean. Reordering removes the bug and the workaround.
- **`onEscape` callback in `map/keyboard.ts`.** Removes the cross-module
  dependency on `map/draw.ts` and makes the keyboard module self-contained.
- **Page becomes declarative.** `MapPage.tsx` reads top-to-bottom as
  "create a map, persist it, give it draw and keyboard behavior, render
  the shell with the toolbars." No imperative `useEffect`, no context
  bag, no inline styled-components.
