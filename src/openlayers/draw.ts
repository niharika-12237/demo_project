import { clearStorage } from "./storage";
import type { VectorBundle } from "./layers";
import { dispatchFeatureEvent } from "../events/featureBus";

export const clearAll = (vectors: VectorBundle): void => {
  vectors.pointSource.clear();
  vectors.lineSource.clear();
  vectors.polygonSource.clear();
  clearStorage();
  dispatchFeatureEvent("map:features-cleared", { source: "clear" });
};
