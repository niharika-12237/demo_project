import { Draw } from "ol/interaction";
import { FaCircle } from "react-icons/fa";

import { dispatchFeatureEvent } from "../events/featureBus";
import type { Tool } from "./types";

export const drawPointTool: Tool = {
  id: "draw.point",
  label: "Draw point",
  icon: <FaCircle style={{ width: 8, height: 8 }} />,
  group: "primary",
  build: ({ vectors }) => {
    const draw = new Draw({ source: vectors.pointSource, type: "Point" });
    draw.setActive(false);

    draw.on("drawend", (event) => {
      const id = String(event.feature.getId() ?? "");
      dispatchFeatureEvent("map:feature-added", {
        source: "draw",
        ids: id ? [id] : [],
      });
    });

    return {
      interactions: [draw],
      onDeactivate: () => draw.abortDrawing(),
    };
  },
};
