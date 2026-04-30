import OLMap from "ol/Map";
import View from "ol/View";
import DragPan from "ol/interaction/DragPan";
import { defaults as defaultInteractions } from "ol/interaction";
import type BaseLayer from "ol/layer/Base";
import type TileLayer from "ol/layer/Tile";

import { DEFAULT_CENTER, DEFAULT_ZOOM } from "./constants";

export type BasemapId = "osm" | "satellite";

export type CreatedMap = {
  map: OLMap;
  dragPan: DragPan;
};

export const createMap = (
  target: HTMLDivElement,
  layers: BaseLayer[]
): CreatedMap => {
  const dragPan = new DragPan();

  const map = new OLMap({
    target,
    layers,
    view: new View({
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
    }),
    controls: [],
    interactions: defaultInteractions({ dragPan: false, doubleClickZoom: false }),
  });

  map.addInteraction(dragPan);

  // OL needs a size update on the next frame after the container mounts.
  requestAnimationFrame(() => map.updateSize());

  return { map, dragPan };
};

export const setBasemap = (
  osmLayer: TileLayer,
  satelliteLayer: TileLayer,
  which: BasemapId
): void => {
  osmLayer.setVisible(which === "osm");
  satelliteLayer.setVisible(which === "satellite");
};

export const zoomBy = (map: OLMap, delta: number): void => {
  const view = map.getView();
  const current = view.getZoom() ?? 0;
  view.setZoom(current + delta);
};
