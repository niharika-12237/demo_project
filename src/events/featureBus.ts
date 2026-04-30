/**
 * Feature event bus.
 *
 * The single contract between things that mutate map features (tools,
 * import flows) and things that care about those mutations (storage,
 * future telemetry / undo / dirty-state UI).
 *
 * Publishers call `dispatchFeatureEvent`; subscribers register with
 * `onFeatureEvent` and call the returned cleanup on unmount.
 */

export type FeatureEventName =
  | "map:feature-added"
  | "map:feature-changed"
  | "map:feature-removed"
  | "map:features-cleared";

export type FeatureEventSource =
  | "draw"
  | "translate"
  | "modify"
  | "delete"
  | "clear"
  | "import";

export type FeatureEventDetail = {
  source: FeatureEventSource;
  ids?: string[];
};

export const ALL_FEATURE_EVENTS: FeatureEventName[] = [
  "map:feature-added",
  "map:feature-changed",
  "map:feature-removed",
  "map:features-cleared",
];

export const dispatchFeatureEvent = (
  name: FeatureEventName,
  detail: FeatureEventDetail
): void => {
  document.dispatchEvent(new CustomEvent(name, { detail }));
};

export const onFeatureEvent = (
  name: FeatureEventName,
  handler: (detail: FeatureEventDetail) => void
): (() => void) => {
  const wrapped = (event: Event) =>
    handler((event as CustomEvent<FeatureEventDetail>).detail);
  document.addEventListener(name, wrapped);
  return () => document.removeEventListener(name, wrapped);
};
