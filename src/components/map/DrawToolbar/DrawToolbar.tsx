import type { ReactElement } from "react";
import { FaCircle, FaDownload } from "react-icons/fa";
import { TbLine, TbPolygon } from "react-icons/tb";

import ToolButton from "../../ui/ToolButton";
import { Wrapper } from "./DrawToolbar.styles";
import type { DrawType } from "../../../openlayers/draw";

type Props = {
  onDraw: (type: DrawType) => void;
  onExport: () => void;
};

const DrawToolbar = ({ onDraw, onExport }: Props): ReactElement => (
  <Wrapper>
    <ToolButton
      onClick={() => onDraw("Point")}
      aria-label="Draw point"
      data-tooltip="Draw point"
    >
      <FaCircle style={{ width: 8, height: 8 }} />
    </ToolButton>
    <ToolButton
      onClick={() => onDraw("LineString")}
      aria-label="Draw line"
      data-tooltip="Draw line"
    >
      <TbLine />
    </ToolButton>
    <ToolButton
      onClick={() => onDraw("Polygon")}
      aria-label="Draw polygon"
      data-tooltip="Draw polygon"
    >
      <TbPolygon />
    </ToolButton>
    <ToolButton
      onClick={onExport}
      aria-label="Export GeoJSON"
      data-tooltip="Export GeoJSON"
    >
      <FaDownload />
    </ToolButton>
  </Wrapper>
);

export default DrawToolbar;
