import styled from "styled-components";

export const Wrapper = styled.div`
  position: absolute;
  bottom: 16px;
  right: 16px;
  z-index: 10;
  display: flex;
  background: #1f1f1f;
  border-radius: 20px;
  padding: 4px;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.3);
`;

export const Pill = styled.button`
  padding: 6px 16px;
  border: none;
  background: transparent;
  color: #fff;
  font-size: 13px;
  border-radius: 16px;
  cursor: pointer;
  transition: background 0.15s ease;

  &:hover {
    background: #2a2a2a;
  }
`;
