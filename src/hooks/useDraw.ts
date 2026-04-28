import { useCallback, useEffect, useRef } from "react";
import type OLMap from "ol/Map";
import type { Draw } from "ol/interaction";

import {
  clearAll,
  createDraw,
  removeDraw,
  type DrawType,
} from "../openlayers/draw";
import { saveFeatures } from "../openlayers/storage";
import type { VectorBundle } from "../openlayers/layers";

export type DrawController = {
  start: (type: DrawType) => void;
  clear: () => void;
  abort: () => void;
};

/**
 * Owns the lifetime of the active OL Draw interaction. Each `start` call
 * removes any previous draw before adding a new one. Cleanup on unmount
 * removes any leftover interaction.
 */
export const useDraw = (
  map: OLMap | undefined,
  vectors: VectorBundle | undefined
): DrawController => {
  const drawRef = useRef<Draw | null>(null);

  const stop = useCallback(() => {
    if (map && drawRef.current) {
      removeDraw(map, drawRef.current);
    }
    drawRef.current = null;
  }, [map]);

  const start = useCallback(
    (type: DrawType) => {
      if (!map || !vectors) return;
      stop();
      const draw = createDraw(vectors, type, () => saveFeatures(vectors));
      drawRef.current = draw;
      map.addInteraction(draw);
    },
    [map, vectors, stop]
  );

  const abort = useCallback(() => {
    drawRef.current?.abortDrawing();
  }, []);

  const clear = useCallback(() => {
    if (vectors) clearAll(vectors);
  }, [vectors]);

  useEffect(() => () => stop(), [stop]);

  return { start, clear, abort };
};
