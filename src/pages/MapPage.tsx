import { useRef } from "react";
import type { ReactElement } from "react";
import { FaDownload } from "react-icons/fa";
import styled from "styled-components";
import "ol/ol.css";

import MapView from "../components/map/MapView";
import ZoomControls from "../components/map/ZoomControls";
import Toolbar from "../components/map/Toolbar";
import BasemapSwitcher from "../components/map/BasemapSwitcher";
import ToolButton from "../components/ui/ToolButton";
import ToolGroup from "../components/ui/ToolGroup";

import { useMap } from "../hooks/useMap";
import { usePersistence } from "../hooks/usePersistence";
import { useSelection } from "../hooks/useSelection";
import { useTools } from "../hooks/useTools";
import { useAmbientActivate } from "../hooks/useAmbientActivate";
import { useKeyboard } from "../hooks/useKeyboard";

import { setBasemap, zoomBy, type BasemapId } from "../openlayers/map";
import { clearAll } from "../openlayers/draw";
import { downloadGeoJson } from "../openlayers/geojson";
import { defaultTools } from "../tools";

const PRIMARY_GROUP = "primary";
const primaryTools = defaultTools.filter((tool) => tool.group === PRIMARY_GROUP);

// ZoomControls (3 btns) at top:12   -> ends at  114
// Toolbar      (4 btns) at top:124  -> ends at  260
// ExportGroup  sits below with a 12px gap.
const ExportGroup = styled(ToolGroup)`
  top: 272px;
  left: 12px;
`;

const MapPage = (): ReactElement => {
  const targetRef = useRef<HTMLDivElement | null>(null);

  const bundle = useMap(targetRef);
  usePersistence(bundle?.vectors);
  const selection = useSelection();
  const tools = useTools(bundle?.map, bundle?.vectors, selection, defaultTools);
  const activeToolId = tools.active[PRIMARY_GROUP] ?? null;

  useAmbientActivate(bundle?.map, selection, activeToolId, tools.activate);

  useKeyboard(bundle?.map, bundle?.dragPan, () =>
    tools.activate(null, PRIMARY_GROUP)
  );

  const handleZoomIn = () => bundle && zoomBy(bundle.map, 1);
  const handleZoomOut = () => bundle && zoomBy(bundle.map, -1);
  const handleClear = () => bundle && clearAll(bundle.vectors);
  const handleExport = () => bundle && downloadGeoJson(bundle.vectors);
  const handleBasemapChange = (which: BasemapId) =>
    bundle && setBasemap(bundle.osm, bundle.satellite, which);

  return (
    <MapView ref={targetRef}>
      <ZoomControls
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onClear={handleClear}
      />
      <Toolbar
        tools={primaryTools}
        activeId={activeToolId}
        onActivate={(id) => tools.activate(id, PRIMARY_GROUP)}
      />
      <ExportGroup>
        <ToolButton
          onClick={handleExport}
          aria-label="Export GeoJSON"
          data-tooltip="Export GeoJSON"
        >
          <FaDownload />
        </ToolButton>
      </ExportGroup>
      <BasemapSwitcher onChange={handleBasemapChange} />
    </MapView>
  );
};

export default MapPage;
