import styled from "@emotion/styled";

export const CardContainer = styled.section`
  background-color: var(--page);
  border: 1px solid var(--border);
  border-radius: 20px;
  box-shadow: var(--shadow);
  padding: 24px 28px;
  overflow-x: auto;

  @media (max-width: 768px) {
    padding: 18px 16px;
    border-radius: 16px;
  }
`;

export const TableGrid = styled.div`
  --day-columns: minmax(0, 1fr) repeat(7, clamp(34px, 5vw, 48px));
  --day-gap: clamp(4px, 1vw, 12px);
`;

export const HeaderRow = styled.div`
  display: grid;
  grid-template-columns: var(--day-columns);
  align-items: center;
  gap: var(--day-gap);
  padding-bottom: 16px;
  border-bottom: 1px solid var(--border);

  @media (max-width: 600px) {
    display: block;
  }
`;

export const HeaderLabel = styled.span`
  color: var(--muted);
  font-size: 0.85rem;
  font-weight: 500;
  line-height: 1.3;
`;

export const DayHeader = styled.span`
  color: var(--muted);
  font-size: 0.85rem;
  font-weight: 500;
  text-align: center;

  @media (max-width: 600px) {
    display: none;
  }
`;

export const HabitRow = styled.div`
  display: grid;
  grid-template-columns: var(--day-columns);
  align-items: center;
  gap: var(--day-gap);
  padding: 18px 0;
  border-bottom: 1px solid var(--border);

  @media (max-width: 600px) {
    grid-template-columns: repeat(7, minmax(0, 1fr));
    row-gap: 12px;
  }

  &:last-child {
    border-bottom: none;
    padding-bottom: 4px;
  }
`;

export const HabitInfo = styled.div`
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;

  @media (max-width: 600px) {
    grid-column: 1 / -1;
  }
`;

export const DreamThumbBox = styled.div<{ hasImage?: boolean }>`
  position: relative;
  flex-shrink: 0;
  width: 48px;
  height: 48px;
  border-radius: 14px;
  background-color: ${({ hasImage }) => (hasImage ? "var(--surface)" : "var(--lavender)")};
  border: 1px solid ${({ hasImage }) => (hasImage ? "var(--border)" : "transparent")};
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  color: var(--purple);
`;

export const DreamThumbImage = styled.img`
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
`;

export const HabitTextGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
`;

export const HabitTitleRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
`;

export const HabitTitle = styled.h3`
  color: var(--ink);
  font-family: "Inter", sans-serif;
  font-size: 1rem;
  font-weight: 600;
  line-height: 1.35;
  overflow-wrap: anywhere;
`;

export const DreamTag = styled.span`
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  background-color: var(--lavender);
  color: var(--violet);
  font-size: 0.72rem;
  font-weight: 600;
  line-height: 1.3;
  max-width: 180px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

export const CompletionText = styled.p`
  color: var(--muted);
  font-size: 0.82rem;
  font-weight: 400;
  line-height: 1.3;
`;

export const DayCell = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
`;

export const DayToggleButton = styled.button<{ completed: boolean }>`
  width: min(100%, 36px);
  height: 36px;
  border-radius: 50%;
  border: none;
  padding: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background-color: ${({ completed }) => (completed ? "var(--purple)" : "#e5e7eb")};
  color: ${({ completed }) => (completed ? "#ffffff" : "#9ca3af")};
  font-size: ${({ completed }) => (completed ? "0.85rem" : "0.68rem")};
  font-weight: 600;
  line-height: 1;
  transition:
    background-color 0.2s ease,
    color 0.2s ease,
    transform 0.15s ease;

  &:hover {
    background-color: ${({ completed }) => (completed ? "var(--purple-dark)" : "#d1d5db")};
    transform: scale(1.05);
  }

  &:active {
    transform: scale(0.96);
  }

  &:focus-visible {
    outline: 2px solid var(--lavender);
    outline-offset: 2px;
  }
`;
