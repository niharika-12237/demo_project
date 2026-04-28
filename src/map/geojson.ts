import GeoJSON from "ol/format/GeoJSON";
import type Feature from "ol/Feature";

import { DATA_PROJECTION, FEATURE_PROJECTION } from "./constants";
import type { VectorBundle } from "./layers";
import { downloadJson } from "../utils/download";

const format = new GeoJSON();

const collectFeatures = (vectors: VectorBundle): Feature[] => [
  ...vectors.pointSource.getFeatures(),
  ...vectors.lineSource.getFeatures(),
  ...vectors.polygonSource.getFeatures(),
];

export const featuresToGeoJson = (vectors: VectorBundle): object =>
  format.writeFeaturesObject(collectFeatures(vectors), {
    dataProjection: DATA_PROJECTION,
    featureProjection: FEATURE_PROJECTION,
  });

export const parseGeoJsonFeatures = (raw: string): Feature[] =>
  format.readFeatures(JSON.parse(raw), {
    dataProjection: DATA_PROJECTION,
    featureProjection: FEATURE_PROJECTION,
  });

export const downloadGeoJson = (
  vectors: VectorBundle,
  filename = "map-data.geojson"
): void => {
  downloadJson(featuresToGeoJson(vectors), filename);
};
