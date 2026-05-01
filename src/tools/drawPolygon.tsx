import { Draw } from "ol/interaction";
import { TbPolygon } from "react-icons/tb";

import { dispatchFeatureEvent } from "../events/featureBus";
import type { Tool } from "./types";

export const drawPolygonTool: Tool = {
  id: "draw.polygon",
  label: "Draw polygon",
  icon: <TbPolygon />,
  group: "primary",
  build: ({ vectors }) => {
    const draw = new Draw({ source: vectors.polygonSource, type: "Polygon" });
    draw.setActive(false);

    draw.on("drawend", (event) => {
      const id = String(event.feature.getId() ?? "");
      queueMicrotask(() =>
        dispatchFeatureEvent("map:feature-added", {
          source: "draw",
          ids: id ? [id] : [],
        })
      );
    });

    return {
      interactions: [draw],
      onDeactivate: () => draw.abortDrawing(),
    };
  },
};
