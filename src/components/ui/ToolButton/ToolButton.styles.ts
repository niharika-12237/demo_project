import styled from "styled-components";

export const ToolButtonBase = styled.button<{ $active?: boolean }>`
  position: relative;
  width: 34px;
  height: 34px;
  padding: 6px;
  border: none;
  background: ${(p) => (p.$active ? "#facc15" : "#1f1f1f")};
  color: ${(p) => (p.$active ? "#1f1f1f" : "#fff")};
  font-size: 14px;
  font-weight: bold;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  line-height: 1;

  svg {
    width: 14px;
    height: 14px;
    display: block;
  }

  & + & {
    border-top: 1px solid #3a3a3a;
  }

  &:hover {
    background: ${(p) => (p.$active ? "#eab308" : "#2a2a2a")};
  }

  &[data-tooltip]::after {
    content: attr(data-tooltip);
    position: absolute;
    left: calc(100% + 8px);
    top: 50%;
    transform: translateY(-50%);
    background: #1f1f1f;
    color: #fff;
    font-size: 12px;
    font-weight: 500;
    padding: 6px 10px;
    border-radius: 4px;
    white-space: nowrap;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.3);
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.15s ease;
    z-index: 20;
  }

  &[data-tooltip]:hover::after {
    opacity: 1;
  }
`;
