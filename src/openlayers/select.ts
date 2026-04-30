import type Collection from "ol/Collection";
import type Feature from "ol/Feature";
import type { Condition } from "ol/events/condition";
import { DragBox, Select, Translate } from "ol/interaction";
import type { Extent } from "ol/extent";
import { Circle as CircleStyle, Fill, Stroke, Style } from "ol/style";
import type { StyleLike } from "ol/style/Style";

import type { VectorBundle } from "./layers";

export const highlightStyle = (): Style =>
  new Style({
    image: new CircleStyle({
      radius: 7,
      fill: new Fill({ color: "#facc15" }),
    }),
    stroke: new Stroke({ color: "#facc15", width: 4 }),
    fill: new Fill({ color: "rgba(250, 204, 21, 0.2)" }),
  });

export const createSelect = (opts: {
  features: Collection<Feature>;
  multi: boolean;
  style: StyleLike;
  condition?: Condition;
}): Select =>
  new Select({
    features: opts.features,
    multi: opts.multi,
    style: opts.style,
    condition: opts.condition,
  });

export const createTranslate = (features: Collection<Feature>): Translate =>
  new Translate({ features });

export const createDragBox = (
  onBoxEnd: (extent: Extent) => void
): DragBox => {
  const dragBox = new DragBox();
  dragBox.on("boxend", () => onBoxEnd(dragBox.getGeometry().getExtent()));
  return dragBox;
};

/**
 * Replace the contents of `collection` with every feature in any of the
 * three vector sources whose geometry intersects `extent`. Used by the
 * multi-select tool's box-drag.
 */
export const selectInExtent = (
  vectors: VectorBundle,
  extent: Extent,
  collection: Collection<Feature>
): void => {
  collection.clear();
  const sources = [
    vectors.pointSource,
    vectors.lineSource,
    vectors.polygonSource,
  ];
  sources.forEach((source) =>
    source.forEachFeatureIntersectingExtent(extent, (feature) => {
      collection.push(feature);
    })
  );
};
