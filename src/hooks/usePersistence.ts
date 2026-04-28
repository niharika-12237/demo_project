import { useEffect } from "react";

import type { VectorBundle } from "../openlayers/layers";
import { loadFeatures, subscribeAutosave } from "../openlayers/storage";

/**
 * Loads any saved features from localStorage as soon as `vectors` is ready,
 * then subscribes the sources to autosave on every feature added. Order is
 * important: hydrate before subscribe so loaded features don't trigger a save
 * each.
 */
export const usePersistence = (vectors: VectorBundle | undefined): void => {
  useEffect(() => {
    if (!vectors) return;
    loadFeatures(vectors);
    return subscribeAutosave(vectors);
  }, [vectors]);
};
