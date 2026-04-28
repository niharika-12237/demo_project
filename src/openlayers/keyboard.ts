import OLMap from "ol/Map";
import type DragPan from "ol/interaction/DragPan";

import { PAN_STEP } from "./constants";

const ARROW_DELTAS: Record<string, [number, number]> = {
  ArrowUp: [0, PAN_STEP],
  ArrowDown: [0, -PAN_STEP],
  ArrowLeft: [-PAN_STEP, 0],
  ArrowRight: [PAN_STEP, 0],
};

/**
 * Wires global keyboard shortcuts:
 *  - Escape: cancel any in-progress draw
 *  - Arrow keys: pan the view by PAN_STEP
 *  - Ctrl+P: toggle the DragPan interaction
 *
 * Returns a cleanup that removes the listener.
 */
export const attachKeyboardControls = (
  map: OLMap,
  dragPan: DragPan,
  onEscape?: () => void
): (() => void) => {
  let panningEnabled = true;

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      onEscape?.();
      return;
    }

    if (event.ctrlKey && event.key.toLowerCase() === "p") {
      panningEnabled = !panningEnabled;
      dragPan.setActive(panningEnabled);
      return;
    }

    const delta = ARROW_DELTAS[event.key];
    if (!delta) return;

    const view = map.getView();
    const center = view.getCenter();
    if (!center) return;

    view.setCenter([center[0] + delta[0], center[1] + delta[1]]);
  };

  window.addEventListener("keydown", handleKeyDown);
  return () => window.removeEventListener("keydown", handleKeyDown);
};
