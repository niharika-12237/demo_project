import { useEffect } from "react";
import type Feature from "ol/Feature";
import type OLMap from "ol/Map";
import type MapBrowserEvent from "ol/MapBrowserEvent";

import type { SelectionStore } from "./useSelection";

const MULTI_SELECT_TOOL_ID = "select.multi";

/**
 * Default-state shortcut: while no toolbar tool is active, a double-click
 * on a feature pre-selects that feature and turns on the Multi-Select tool.
 * From that point on the user single-clicks to select & drag, drag-boxes
 * to multi-select, and clicks empty to clear -- all handled by the tool
 * itself, not this hook.
 *
 * Disabled while any tool is active so it doesn't interfere with drawing.
 */
export const useAmbientActivate = (
  map: OLMap | undefined,
  selection: SelectionStore,
  activeToolId: string | null,
  activate: (id: string | null, group?: string) => void
): void => {
  useEffect(() => {
    if (!map || activeToolId !== null) return;

    const handler = (
      event: MapBrowserEvent<PointerEvent | KeyboardEvent | WheelEvent>
    ) => {
      const feature = map.forEachFeatureAtPixel(
        event.pixel,
        (f) => f as Feature
      );
      if (!feature) return;
      selection.collection.clear();
      selection.collection.push(feature);
      activate(MULTI_SELECT_TOOL_ID);
    };

    map.on("dblclick", handler);
    return () => {
      map.un("dblclick", handler);
    };
  }, [map, selection, activeToolId, activate]);
};
