import type Feature from "ol/Feature";
import type VectorSource from "ol/source/Vector";

import { STORAGE_KEY } from "./constants";
import { featuresToGeoJson, parseGeoJsonFeatures } from "./geojson";
import type { VectorBundle } from "./layers";
import { ALL_FEATURE_EVENTS, onFeatureEvent } from "../events/featureBus";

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
 * Subscribe to the feature event bus and persist on every mutation
 * (add / change / remove / clear). Returns a cleanup that removes
 * all listeners.
 *
 * Call AFTER `loadFeatures` so initial hydration doesn't trigger a
 * save per loaded feature.
 */
export const subscribeAutosave = (vectors: VectorBundle): (() => void) => {
  const handler = () => saveFeatures(vectors);
  const offs = ALL_FEATURE_EVENTS.map((name) => onFeatureEvent(name, handler));
  return () => offs.forEach((off) => off());
};
