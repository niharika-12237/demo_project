import { useRef } from "react";
import type { ReactElement } from "react";
import "ol/ol.css";

import MapView from "../components/map/MapView";
import ZoomControls from "../components/map/ZoomControls";
import DrawToolbar from "../components/map/DrawToolbar";
import BasemapSwitcher from "../components/map/BasemapSwitcher";

import { useMap } from "../hooks/useMap";
import { usePersistence } from "../hooks/usePersistence";
import { useDraw } from "../hooks/useDraw";
import { useKeyboard } from "../hooks/useKeyboard";

import { setBasemap, zoomBy, type BasemapId } from "../openlayers/map";
import { downloadGeoJson } from "../openlayers/geojson";

const MapPage = (): ReactElement => {
  const targetRef = useRef<HTMLDivElement | null>(null);

  const bundle = useMap(targetRef);
  usePersistence(bundle?.vectors);
  const draw = useDraw(bundle?.map, bundle?.vectors);
  useKeyboard(bundle?.map, bundle?.dragPan, draw.abort);

  const handleZoomIn = () => bundle && zoomBy(bundle.map, 1);
  const handleZoomOut = () => bundle && zoomBy(bundle.map, -1);
  const handleExport = () => bundle && downloadGeoJson(bundle.vectors);
  const handleBasemapChange = (which: BasemapId) =>
    bundle && setBasemap(bundle.osm, bundle.satellite, which);

  return (
    <MapView ref={targetRef}>
      <ZoomControls
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onClear={draw.clear}
      />
      <DrawToolbar onDraw={draw.start} onExport={handleExport} />
      <BasemapSwitcher onChange={handleBasemapChange} />
    </MapView>
  );
};

export default MapPage;
