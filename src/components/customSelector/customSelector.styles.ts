import styled from "@emotion/styled";

export const SelectorRoot = styled.div`
  position: relative;
  width: 100%;
`;

export const SelectorButton = styled.button<{ $hasError?: boolean }>`
  width: 100%;
  min-height: 46px;
  padding: 12px 44px 12px 16px;
  border: 1px solid ${({ $hasError }) =>
    $hasError ? "#f87171" : "rgba(255, 255, 255, 0.4)"};
  border-radius: 12px;
  outline: none;
  background: #6d3abd;
  color: #ffffff;
  font-size: 14px;
  text-align: left;
  transition:
    border-color 0.2s ease,
    background-color 0.2s ease,
    box-shadow 0.2s ease;

  &:hover:not(:disabled) {
    background: #733dd0;
  }

  &:focus-visible,
  &[aria-expanded="true"] {
    border-color: #ffffff;
    background: #733dd0;
    box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.15);
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.65;
  }
`;

export const SelectorValue = styled.span`
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const Arrow = styled.span<{ $open: boolean }>`
  position: absolute;
  top: 50%;
  right: 16px;
  width: 8px;
  height: 8px;
  border-right: 2px solid currentColor;
  border-bottom: 2px solid currentColor;
  color: #ffffff;
  transform: ${({ $open }) =>
    $open ? "translateY(-25%) rotate(225deg)" : "translateY(-65%) rotate(45deg)"};
  transition: transform 0.18s ease;
  pointer-events: none;
`;

export const OptionsList = styled.div`
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  z-index: 30;
  width: 100%;
  max-height: 220px;
  overflow-y: auto;
  padding: 6px;
  border: 1px solid rgba(91, 33, 182, 0.14);
  border-radius: 14px;
  background: #ffffff;
  box-shadow: 0 14px 34px rgba(91, 33, 182, 0.18);

  @media (max-width: 520px) {
    max-height: min(220px, 35vh);
  }
`;

export const Option = styled.button<{ $selected: boolean }>`
  width: 100%;
  min-height: 40px;
  padding: 9px 12px;
  border: none;
  border-radius: 9px;
  background: ${({ $selected }) => ($selected ? "var(--lavender)" : "#ffffff")};
  color: ${({ $selected }) => ($selected ? "var(--violet)" : "var(--ink)")};
  font-size: 14px;
  font-weight: ${({ $selected }) => ($selected ? 700 : 500)};
  text-align: left;
  cursor: pointer;

  &:hover,
  &:focus-visible {
    background: var(--lavender);
    color: var(--violet);
    outline: none;
  }
`;