# Implemented features

This document describes what the map application does today and how to use it.

---

## Map & navigation

| Feature | Description |
|--------|-------------|
| **Pan** | Drag with the mouse (when DragPan is enabled). |
| **Zoom** | Use **+** / **−** on the left toolbar. |
| **Basemap** | Toggle **OSM** (OpenStreetMap) or **Satellite** (OpenTopo-style tiles) via the control at the bottom-right. |
| **Arrow keys** | Pan the map in fixed steps. |
| **Ctrl+P** | Toggle mouse drag-pan on or off. |

---

## Drawing tools

Tools live on the left toolbar. Only **one primary tool** can be active at a time.

| Tool | Geometry | Behavior |
|------|-----------|----------|
| **Draw point** | Point | Click on the map to place a point. |
| **Draw line** | LineString | Click vertices; double-click or finish to complete the line (standard OpenLayers Draw). |
| **Draw polygon** | Polygon | Click vertices; close the ring per OL Draw behavior. |

While a drawing tool is active:

- You are in **draw-only** mode for that geometry type.
- **Escape** deactivates the current tool and cancels any sketch in progress.
- Clicking the **same** tool button again toggles it off (no tool selected).

---

## Selection & moving features (translate)

### Multi-select tool (toolbar)

When **Multi-select** is active:

| Action | Result |
|--------|--------|
| **Single-click** a feature | Selects it (yellow highlight). You can **drag** to move it. |
| **Single-click** empty map | Clears the selection. |
| **Drag a box** on empty area | Selects every feature (points, lines, polygons) whose geometry intersects the box. |
| **Drag** a selected feature | Moves all currently selected features together. |

Click the Multi-select button again to turn the tool off (selection is cleared).

### Default mode (no tool selected)

When **no** toolbar tool is active:

| Action | Result |
|--------|--------|
| **Double-click** a feature | Turns **Multi-select** on and **selects** that feature so you can drag immediately. |

Double-click zoom on the map is **disabled** so this gesture does not conflict with zooming.

---

## Data lifecycle

| Feature | Description |
|--------|-------------|
| **Autosave** | Drawn and edited features are saved to the browser’s **localStorage** under the key `map-data`. Saves run when features are added, moved (after translate), or cleared. |
| **Load on startup** | Saved GeoJSON is restored when the app loads. |
| **Clear all** | Trash icon on the zoom strip removes all features from the map and clears stored data. |
| **Export** | Download button exports all features as a **GeoJSON** file (`map-data.geojson` by default), with coordinates in **EPSG:4326** (longitude/latitude). |

---

## Architecture (high level)

These choices keep the code easy to extend:

- **Tool registry** — Each capability (draw point / line / polygon, multi-select) is a small module in `src/tools/`. The orchestrator enables one primary tool at a time without rewriting the main page.
- **Shared selection** — One OpenLayers `Collection<Feature>` (`useSelection`) is shared by multi-select and the default double-click shortcut.
- **Feature event bus** — Mutations announce `map:feature-added`, `map:feature-changed`, `map:feature-removed`, and `map:features-cleared` on `document`. Persistence subscribes there so saving stays decoupled from individual tools.

For a deeper design write-up, see `docs/Translate/implementation-plan.md`.

---

## Technical notes

- **Stack:** React (Create React App), TypeScript, OpenLayers, styled-components.
- **Production build output:** `build/` (CRA default), not Vite’s `dist/`.
- **Draw + autosave timing:** OpenLayers fires `drawend` before the feature is inserted into the vector source. The app defers the `map:feature-added` notification with `queueMicrotask` so autosave always sees the new geometry.
