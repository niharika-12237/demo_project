import { drawLineTool } from "./drawLine";
import { drawPointTool } from "./drawPoint";
import { drawPolygonTool } from "./drawPolygon";
import { multiSelectTool } from "./multiSelect";

// Single-feature entry is NOT a toolbar button — default state uses
// `useAmbientActivate` (double-click a feature → Multi-Select turns on).
export const defaultTools = [
  drawPointTool,
  drawLineTool,
  drawPolygonTool,
  multiSelectTool,
];

export type { BuildCtx, BuiltTool, Tool } from "./types";
