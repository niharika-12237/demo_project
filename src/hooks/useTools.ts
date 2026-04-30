import { useCallback, useEffect, useRef, useState } from "react";
import type OLMap from "ol/Map";

import type { VectorBundle } from "../openlayers/layers";
import type { SelectionStore } from "./useSelection";
import type { BuiltTool, Tool } from "../tools/types";

export type ToolsApi = {
  active: Record<string, string | null>;
  activate: (id: string | null, group?: string) => void;
};

/**
 * Builds every tool once when the map is ready, adds all interactions
 * to the map (inactive), and exposes `activate(id, group?)` which
 * deactivates the previous tool in the same group and activates the
 * requested one. Tools are recreated only on map remount.
 */
export const useTools = (
  map: OLMap | undefined,
  vectors: VectorBundle | undefined,
  selection: SelectionStore,
  tools: Tool[]
): ToolsApi => {
  const builtRef = useRef<Map<string, BuiltTool>>(new Map());
  const toolByIdRef = useRef<Map<string, Tool>>(new Map());
  const [active, setActive] = useState<Record<string, string | null>>({});

  useEffect(() => {
    if (!map || !vectors) return;

    const built = builtRef.current;
    const toolsById = toolByIdRef.current;

    tools.forEach((tool) => {
      const builtTool = tool.build({ map, vectors, selection });
      builtTool.interactions.forEach((interaction) =>
        map.addInteraction(interaction)
      );
      built.set(tool.id, builtTool);
      toolsById.set(tool.id, tool);
    });

    return () => {
      built.forEach((builtTool) =>
        builtTool.interactions.forEach((interaction) =>
          map.removeInteraction(interaction)
        )
      );
      built.clear();
      toolsById.clear();
      setActive({});
    };
  }, [map, vectors, selection, tools]);

  const activate = useCallback((id: string | null, group?: string) => {
    setActive((prev) => {
      const targetGroup =
        group ?? (id ? toolByIdRef.current.get(id)?.group : undefined);
      if (!targetGroup) return prev;

      const prevId = prev[targetGroup] ?? null;
      if (prevId === id) return prev;

      if (prevId) {
        const built = builtRef.current.get(prevId);
        built?.interactions.forEach((interaction) => interaction.setActive(false));
        built?.onDeactivate?.();
      }
      if (id) {
        const built = builtRef.current.get(id);
        built?.interactions.forEach((interaction) => interaction.setActive(true));
        built?.onActivate?.();
      }
      return { ...prev, [targetGroup]: id };
    });
  }, []);

  return { active, activate };
};
