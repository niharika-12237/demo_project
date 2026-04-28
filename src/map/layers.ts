import TileLayer from "ol/layer/Tile";
import VectorLayer from "ol/layer/Vector";
import OSM from "ol/source/OSM";
import VectorSource from "ol/source/Vector";
import XYZ from "ol/source/XYZ";

import { TOPO_URL } from "./constants";

export const createOsmLayer = (): TileLayer =>
  new TileLayer({
    source: new OSM(),
    visible: true,
  });

export const createSatelliteLayer = (): TileLayer =>
  new TileLayer({
    source: new XYZ({ url: TOPO_URL }),
    visible: false,
  });

export type VectorBundle = {
  pointSource: VectorSource;
  lineSource: VectorSource;
  polygonSource: VectorSource;
  pointLayer: VectorLayer;
  lineLayer: VectorLayer;
  polygonLayer: VectorLayer;
  layers: VectorLayer[];
};

export const createVectorLayers = (): VectorBundle => {
  const pointSource = new VectorSource();
  const lineSource = new VectorSource();
  const polygonSource = new VectorSource();

  const pointLayer = new VectorLayer({ source: pointSource });
  const lineLayer = new VectorLayer({ source: lineSource });
  const polygonLayer = new VectorLayer({ source: polygonSource });

  return {
    pointSource,
    lineSource,
    polygonSource,
    pointLayer,
    lineLayer,
    polygonLayer,
    layers: [pointLayer, lineLayer, polygonLayer],
  };
};
