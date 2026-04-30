import type Collection from "ol/Collection";
import type Feature from "ol/Feature";
import { FaVectorSquare } from "react-icons/fa";

import {
  createDragBox,
  createSelect,
  createTranslate,
  highlightStyle,
  selectInExtent,
} from "../openlayers/select";
import { dispatchFeatureEvent } from "../events/featureBus";
import type { Tool } from "./types";

const collectIds = (collection: Collection<Feature>): string[] =>
  collection
    .getArray()
    .map((feature) => String(feature.getId() ?? ""))
    .filter(Boolean);

export const multiSelectTool: Tool = {
  id: "select.multi",
  label: "Multi-select (drag a box)",
  icon: <FaVectorSquare />,
  group: "primary",
  build: ({ vectors, selection }) => {
    const select = createSelect({
      features: selection.collection,
      multi: true,
      style: highlightStyle(),
    });
    const translate = createTranslate(selection.collection);
    const dragBox = createDragBox((extent) =>
      selectInExtent(vectors, extent, selection.collection)
    );

    // Order matters: OL evaluates interactions last-added-first.
    // Translate must come AFTER DragBox so it gets first crack at
    // drags that start on a selected feature; DragBox handles the rest.
    const ordered = [select, dragBox, translate];

    ordered.forEach((interaction) => interaction.setActive(false));

    translate.on("translateend", () => {
      dispatchFeatureEvent("map:feature-changed", {
        source: "translate",
        ids: collectIds(selection.collection),
      });
    });

    return {
      interactions: ordered,
      onActivate: () =>
        ordered.forEach((interaction) => interaction.setActive(true)),
      onDeactivate: () => {
        ordered.forEach((interaction) => interaction.setActive(false));
        selection.clear();
      },
    };
  },
};
