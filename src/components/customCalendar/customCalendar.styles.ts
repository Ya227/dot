import styled from "@emotion/styled";

export type CalendarTheme = "purple" | "light";

export const CalendarRoot = styled.div`
  position: relative;
  width: 100%;
`;

export const CalendarButton = styled.button<{
  $theme: CalendarTheme;
  $hasError: boolean;
}>`
  width: 100%;
  min-height: 44px;
  padding: 11px 42px 11px 16px;
  border: 1px solid ${({ $theme, $hasError }) =>
    $hasError
      ? "#f87171"
      : $theme === "purple"
        ? "rgba(255, 255, 255, 0.4)"
        : "var(--border)"};
  border-radius: ${({ $theme }) => ($theme === "purple" ? "12px" : "0.55rem")};
  outline: none;
  background: ${({ $theme }) => ($theme === "purple" ? "#6d3abd" : "var(--surface)")};
  color: ${({ $theme }) => ($theme === "purple" ? "#ffffff" : "var(--ink)")};
  font-size: 14px;
  text-align: left;
  transition:
    border-color 0.2s ease,
    background-color 0.2s ease,
    box-shadow 0.2s ease;

  &:hover:not(:disabled) {
    background: ${({ $theme }) =>
      $theme === "purple" ? "#733dd0" : "var(--lavender)"};
  }

  &:focus-visible,
  &[aria-expanded="true"] {
    border-color: ${({ $theme }) => ($theme === "purple" ? "#ffffff" : "var(--purple)")};
    box-shadow: 0 0 0 3px ${({ $theme }) =>
      $theme === "purple" ? "rgba(255, 255, 255, 0.15)" : "rgba(124, 58, 237, 0.12)"};
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.65;
  }
`;

export const CalendarValue = styled.span`
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const CalendarIcon = styled.span`
  position: absolute;
  top: 50%;
  right: 14px;
  width: 17px;
  height: 17px;
  border: 1.5px solid currentColor;
  border-radius: 4px;
  transform: translateY(-50%);
  pointer-events: none;

  &::before {
    content: "";
    position: absolute;
    top: 4px;
    left: 0;
    width: 100%;
    border-top: 1.5px solid currentColor;
  }

  &::after {
    content: "";
    position: absolute;
    top: -4px;
    left: 3px;
    width: 9px;
    height: 5px;
    border-left: 1.5px solid currentColor;
    border-right: 1.5px solid currentColor;
  }
`;

export const CalendarPopup = styled.div`
  position: fixed;
  top: 0;
  left: 0;
  z-index: 40;
  width: min(300px, calc(100vw - 16px));
  max-width: calc(100vw - 32px);
  padding: 14px;
  border: 1px solid var(--border);
  border-radius: 16px;
  background: var(--page);
  box-shadow: 0 18px 45px rgba(91, 33, 182, 0.18);

  @media (max-width: 520px) {
    max-height: calc(100dvh - 16px);
    overflow-y: auto;
    padding: 10px;
    border-radius: 14px;
  }
`;

export const CalendarHeader = styled.div`
  display: grid;
  grid-template-columns: 36px 1fr 36px;
  align-items: center;
  margin-bottom: 10px;
`;

export const CalendarMonth = styled.strong`
  color: var(--ink);
  font-size: 14px;
  text-align: center;
  white-space: nowrap;
`;

export const CalendarNavButton = styled.button`
  width: 32px;
  height: 32px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--violet);
  font-size: 20px;
  line-height: 1;
  cursor: pointer;

  &:hover {
    background: var(--lavender);
  }
`;

export const WeekLabels = styled.div`
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  margin-bottom: 4px;
`;

export const WeekLabel = styled.span`
  color: var(--muted);
  font-size: 11px;
  font-weight: 600;
  text-align: center;
`;

export const DaysGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 3px;
`;

export const DayButton = styled.button<{
  $outside: boolean;
  $selected: boolean;
  $today: boolean;
}>`
  aspect-ratio: 1;
  min-width: 0;
  border: ${({ $selected, $today }) =>
    $selected ? "none" : $today ? "1px solid var(--purple)" : "none"};
  border-radius: 50%;
  background: ${({ $selected }) => ($selected ? "var(--purple)" : "transparent")};
  color: ${({ $outside, $selected }) =>
    $selected ? "#ffffff" : $outside ? "#b8bbc4" : "var(--ink)"};
  font-size: 12px;
  font-weight: ${({ $selected, $today }) => ($selected || $today ? 700 : 500)};
  cursor: pointer;

  &:hover:not(:disabled) {
    background: ${({ $selected }) => ($selected ? "var(--purple-dark)" : "var(--lavender)")};
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.35;
  }
`;