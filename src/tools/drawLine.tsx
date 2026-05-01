import { Draw } from "ol/interaction";
import { TbLine } from "react-icons/tb";

import { dispatchFeatureEvent } from "../events/featureBus";
import type { Tool } from "./types";

export const drawLineTool: Tool = {
  id: "draw.line",
  label: "Draw line",
  icon: <TbLine />,
  group: "primary",
  build: ({ vectors }) => {
    const draw = new Draw({ source: vectors.lineSource, type: "LineString" });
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
