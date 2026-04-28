import styled from "styled-components";

export const ToolGroupBase = styled.div`
  position: absolute;
  z-index: 10;
  display: flex;
  flex-direction: column;
  background: #1f1f1f;
  border-radius: 4px;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.3);

  & > button:first-child {
    border-top-left-radius: 4px;
    border-top-right-radius: 4px;
  }

  & > button:last-child {
    border-bottom-left-radius: 4px;
    border-bottom-right-radius: 4px;
  }
`;
