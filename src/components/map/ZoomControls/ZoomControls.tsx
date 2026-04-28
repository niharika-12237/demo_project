import type { ReactElement } from "react";
import { FaPlus, FaMinus, FaTrashAlt } from "react-icons/fa";

import ToolButton from "../../ui/ToolButton";
import { Wrapper } from "./ZoomControls.styles";

type Props = {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onClear: () => void;
};

const ZoomControls = ({ onZoomIn, onZoomOut, onClear }: Props): ReactElement => (
  <Wrapper>
    <ToolButton onClick={onZoomIn} aria-label="Zoom in" data-tooltip="Zoom in">
      <FaPlus />
    </ToolButton>
    <ToolButton onClick={onZoomOut} aria-label="Zoom out" data-tooltip="Zoom out">
      <FaMinus />
    </ToolButton>
    <ToolButton onClick={onClear} aria-label="Clear all" data-tooltip="Clear all">
      <FaTrashAlt />
    </ToolButton>
  </Wrapper>
);

export default ZoomControls;
