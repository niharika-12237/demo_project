import { drawLineTool } from "./drawLine";
import { drawPointTool } from "./drawPoint";
import { drawPolygonTool } from "./drawPolygon";
import { multiSelectTool } from "./multiSelect";

// Single-feature select is NOT a toolbar tool — it's exposed ambiently
// via `useAmbientSelect` (double-click any feature to select + drag).
export const defaultTools = [
  drawPointTool,
  drawLineTool,
  drawPolygonTool,
  multiSelectTool,
];

export type { BuildCtx, BuiltTool, Tool } from "./types";
