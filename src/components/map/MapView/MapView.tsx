import { forwardRef } from "react";
import type { ReactNode } from "react";

import { Layout, MapContainer } from "./MapView.styles";

type Props = {
  children?: ReactNode;
};

/**
 * Renders the full-screen map shell. The forwarded ref is the DOM node
 * that OpenLayers mounts into. Children render absolutely-positioned
 * controls layered over the map.
 */
const MapView = forwardRef<HTMLDivElement, Props>(({ children }, ref) => (
  <Layout>
    <MapContainer ref={ref}>{children}</MapContainer>
  </Layout>
));

MapView.displayName = "MapView";

export default MapView;
