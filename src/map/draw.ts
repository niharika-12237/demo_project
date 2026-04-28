import OLMap from "ol/Map";
import { Draw } from "ol/interaction";
import type VectorSource from "ol/source/Vector";

import { clearStorage } from "./storage";
import type { VectorBundle } from "./layers";

export type DrawType = "Point" | "LineString" | "Polygon";

const sourceFor = (type: DrawType, vectors: VectorBundle): VectorSource => {
  if (type === "Point") return vectors.pointSource;
  if (type === "LineString") return vectors.lineSource;
  return vectors.polygonSource;
};

export const createDraw = (
  vectors: VectorBundle,
  type: DrawType,
  onDrawEnd?: () => void
): Draw => {
  const draw = new Draw({
    source: sourceFor(type, vectors),
    type,
  });
  if (onDrawEnd) {
    draw.on("drawend", onDrawEnd);
  }
  return draw;
};

export const removeDraw = (map: OLMap, draw: Draw): void => {
  map.removeInteraction(draw);
};

export const clearAll = (vectors: VectorBundle): void => {
  vectors.pointSource.clear();
  vectors.lineSource.clear();
  vectors.polygonSource.clear();
  clearStorage();
};
