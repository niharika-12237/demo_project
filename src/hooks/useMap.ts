import { useEffect, useState } from "react";
import type { RefObject } from "react";
import type OLMap from "ol/Map";
import type DragPan from "ol/interaction/DragPan";
import type TileLayer from "ol/layer/Tile";

import {
  createOsmLayer,
  createSatelliteLayer,
  createVectorLayers,
  type VectorBundle,
} from "../openlayers/layers";
import { createMap } from "../openlayers/map";

export type MapBundle = {
  map: OLMap;
  dragPan: DragPan;
  vectors: VectorBundle;
  osm: TileLayer;
  satellite: TileLayer;
};

/**
 * Mounts an OpenLayers map into the given container ref. Returns the bundle of
 * map, layers, and interactions once ready, or null while not yet mounted.
 */
export const useMap = (
  targetRef: RefObject<HTMLDivElement | null>
): MapBundle | null => {
  const [bundle, setBundle] = useState<MapBundle | null>(null);

  useEffect(() => {
    const target = targetRef.current;
    if (!target) return;

    const osm = createOsmLayer();
    const satellite = createSatelliteLayer();
    const vectors = createVectorLayers();
    const { map, dragPan } = createMap(target, [
      osm,
      satellite,
      ...vectors.layers,
    ]);

    setBundle({ map, dragPan, vectors, osm, satellite });

    return () => {
      map.setTarget(undefined);
      setBundle(null);
    };
  }, [targetRef]);

  return bundle;
};
