import { useMemo } from "react";
import Collection from "ol/Collection";
import type Feature from "ol/Feature";

export type SelectionStore = {
  collection: Collection<Feature>;
  clear: () => void;
  count: () => number;
};

/**
 * Owns a single `Collection<Feature>` for the lifetime of the page.
 * Every tool that selects, translates, modifies, or deletes features
 * reads and writes this collection so they share a single notion of
 * "the current selection".
 */
export const useSelection = (): SelectionStore =>
  useMemo(() => {
    const collection = new Collection<Feature>();
    return {
      collection,
      clear: () => collection.clear(),
      count: () => collection.getLength(),
    };
  }, []);
