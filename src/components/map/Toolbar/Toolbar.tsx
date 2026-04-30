import type { ReactElement } from "react";

import ToolButton from "../../ui/ToolButton";
import type { Tool } from "../../../tools/types";
import { Wrapper } from "./Toolbar.styles";

type Props = {
  tools: Tool[];
  activeId: string | null;
  onActivate: (id: string | null) => void;
};

const Toolbar = ({ tools, activeId, onActivate }: Props): ReactElement => (
  <Wrapper>
    {tools.map((tool) => (
      <ToolButton
        key={tool.id}
        $active={activeId === tool.id}
        aria-label={tool.label}
        data-tooltip={tool.label}
        onClick={() => onActivate(activeId === tool.id ? null : tool.id)}
      >
        {tool.icon}
      </ToolButton>
    ))}
  </Wrapper>
);

export default Toolbar;
