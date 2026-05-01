# Map App

A browser-based map for drawing **points**, **lines**, and **polygons** on top of OpenStreetMap-style basemaps. Features persist in **localStorage**, can be **exported as GeoJSON**, and can be **selected and moved** with a dedicated multi-select mode.

Built with **React**, **TypeScript**, **OpenLayers**, and **styled-components** (Create React App).

---

## Quick start

```bash
npm install
npm start
```

Open [http://localhost:3000](http://localhost:3000).

Other scripts:

| Command | Purpose |
|--------|---------|
| `npm run build` | Production bundle → **`build/`** folder |
| `npm test` | Run tests |

---

## What’s implemented

A full checklist of behavior, shortcuts, and architecture lives in **[docs/FEATURES.md](./docs/FEATURES.md)**.

Short summary:

- Draw point / line / polygon (one active tool at a time).
- Multi-select: click to select and drag, box-drag to select many, click empty to clear.
- With **no** tool selected: **double-click** a feature to enable multi-select and select that feature.
- Basemap switch (OSM / satellite-style tiles), zoom controls, clear map, export GeoJSON.
- Autosave / reload from **localStorage** (`map-data`).

---

## Project layout

```text
src/
  pages/MapPage.tsx     Main screen — wires hooks and UI
  hooks/                Map mount, tools, selection, persistence, keyboard, ambient activate
  tools/                Tool registry (draw + multi-select)
  openlayers/           Map, layers, GeoJSON, storage, interactions helpers
  events/featureBus.ts  Custom events for persistence and future subscribers
  components/           Map shell, toolbar, controls
docs/
  FEATURES.md           User-facing feature list (submit alongside README)
  Translate/            Requirement & implementation plan for translate / tools
```

---

## Documentation

- **[docs/FEATURES.md](./docs/FEATURES.md)** — Implemented features and how to use them.
- **[docs/Translate/requirement.md](./docs/Translate/requirement.md)** — Original translate / interaction requirements.
- **[docs/Translate/implementation-plan.md](./docs/Translate/implementation-plan.md)** — Architecture and design notes (tool registry, event bus, selection).

---

## Learn More (CRA)

This project was bootstrapped with [Create React App](https://github.com/facebook/create-react-app). See the [CRA documentation](https://facebook.github.io/create-react-app/docs/getting-started) for generic tooling topics (testing, deployment, eject).
