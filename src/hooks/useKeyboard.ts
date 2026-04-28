import { useEffect } from "react";
import type OLMap from "ol/Map";
import type DragPan from "ol/interaction/DragPan";

import { attachKeyboardControls } from "../openlayers/keyboard";

/**
 * Attaches global keyboard shortcuts (arrow pan, Ctrl+P toggle, Escape) once
 * the map and dragPan are available. `onEscape` is invoked on Escape so the
 * page can wire it to draw cancellation.
 */
export const useKeyboard = (
  map: OLMap | undefined,
  dragPan: DragPan | undefined,
  onEscape?: () => void
): void => {
  useEffect(() => {
    if (!map || !dragPan) return;
    return attachKeyboardControls(map, dragPan, onEscape);
  }, [map, dragPan, onEscape]);
};
