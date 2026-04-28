import type Feature from "ol/Feature";
import type VectorSource from "ol/source/Vector";

import { STORAGE_KEY } from "./constants";
import { featuresToGeoJson, parseGeoJsonFeatures } from "./geojson";
import type { VectorBundle } from "./layers";

const sourceForFeature = (
  feature: Feature,
  vectors: VectorBundle
): VectorSource | null => {
  const type = feature.getGeometry()?.getType();
  if (type === "Point" || type === "MultiPoint") return vectors.pointSource;
  if (type === "LineString" || type === "MultiLineString") return vectors.lineSource;
  if (type === "Polygon" || type === "MultiPolygon") return vectors.polygonSource;
  return null;
};

export const saveFeatures = (vectors: VectorBundle): void => {
  const geojson = featuresToGeoJson(vectors);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(geojson));
};

export const loadFeatures = (vectors: VectorBundle): void => {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return;

  const features = parseGeoJsonFeatures(raw);
  features.forEach((feature) => {
    const source = sourceForFeature(feature, vectors);
    source?.addFeature(feature);
  });
};

export const clearStorage = (): void => {
  localStorage.removeItem(STORAGE_KEY);
};

/**
 * Subscribe to feature additions on every vector source and persist on each
 * change. Returns a cleanup that removes all listeners.
 *
 * Call AFTER `loadFeatures` so initial hydration doesn't trigger a save per
 * feature.
 */
export const subscribeAutosave = (vectors: VectorBundle): (() => void) => {
  const handler = () => saveFeatures(vectors);
  const sources = [vectors.pointSource, vectors.lineSource, vectors.polygonSource];
  sources.forEach((s) => s.on("addfeature", handler));
  return () => sources.forEach((s) => s.un("addfeature", handler));
};
