import type { ReactNode } from "react";
import type Interaction from "ol/interaction/Interaction";
import type OLMap from "ol/Map";

import type { VectorBundle } from "../openlayers/layers";
import type { SelectionStore } from "../hooks/useSelection";

export type BuildCtx = {
  map: OLMap;
  vectors: VectorBundle;
  selection: SelectionStore;
};

export type BuiltTool = {
  interactions: Interaction[];
  onActivate?: () => void;
  onDeactivate?: () => void;
};

export type Tool = {
  id: string;
  label: string;
  icon: ReactNode;
  group: string;
  build: (ctx: BuildCtx) => BuiltTool;
};
