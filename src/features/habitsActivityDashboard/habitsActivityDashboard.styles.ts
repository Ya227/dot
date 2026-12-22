import styled from "@emotion/styled";

export const DashboardCard = styled.section`
  background-color: var(--page);
  border: 1px solid var(--border);
  border-radius: 20px;
  box-shadow: var(--shadow);
  padding: 24px 28px;
  margin-top: 24px;

  @media (max-width: 768px) {
    padding: 18px 16px;
    border-radius: 16px;
  }

  @media (max-width: 600px) {
    margin-top: 16px;
    padding: 16px 12px;
    border-radius: 14px;
  }
`;

export const TopHeader = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 24px;
  flex-wrap: wrap;

  @media (max-width: 600px) {
    gap: 12px;
    margin-bottom: 16px;
  }
`;

export const TitleGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

export const SectionTitle = styled.h2`
  color: var(--ink);
  font-family: "Plus Jakarta Sans", "Inter", sans-serif;
  font-size: 1.25rem;
  font-weight: 700;
  line-height: 1.3;
  letter-spacing: -0.025em;
`;

export const MonthLabel = styled.p`
  color: var(--muted);
  font-size: 0.9rem;
  font-weight: 400;
  line-height: 1.4;
`;

export const HeaderRight = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;

  @media (max-width: 600px) {
    width: 100%;
    gap: 8px;
  }
`;

export const SelectedDaySummary = styled.div`
  padding: 6px 12px;
  border-radius: 999px;
  background-color: var(--surface);
  border: 1px solid var(--border);
  color: var(--body);
  font-size: 0.82rem;
  font-weight: 500;
  line-height: 1.35;

  @media (max-width: 400px) {
    padding: 6px 9px;
    font-size: 0.75rem;
  }

  strong {
    color: var(--violet);
    font-weight: 600;
  }
`;

export const CompletionBadge = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 6px 14px;
  border-radius: 999px;
  background-color: #d1fae5;
  color: #059669;
  font-size: 0.85rem;
  font-weight: 600;
  line-height: 1.3;
  white-space: nowrap;

  @media (max-width: 400px) {
    padding: 6px 10px;
    font-size: 0.78rem;
  }
`;

export const DetailsButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 34px;
  padding: 6px 10px;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--page);
  color: var(--violet);
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;

  &:hover {
    border-color: #c4b5fd;
    background: var(--lavender);
  }

  &:focus-visible {
    outline: 2px solid var(--lavender);
    outline-offset: 2px;
  }
`;

export const DetailsCount = styled.span`
  min-width: 20px;
  height: 20px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  background: var(--lavender);
  color: var(--violet);
  font-size: 0.72rem;
`;

export const DetailsBackdrop = styled.div`
  position: fixed;
  inset: 0;
  z-index: 1100;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(17, 24, 39, 0.48);
  backdrop-filter: blur(2px);
`;

export const DetailsDialog = styled.div`
  width: min(440px, 100%);
  max-height: min(560px, calc(100dvh - 48px));
  overflow: auto;
  padding: 22px;
  border: 1px solid var(--border);
  border-radius: 20px;
  background: var(--page);
  box-shadow: 0 20px 50px rgba(91, 33, 182, 0.22);

  @media (max-width: 600px) {
    padding: 18px 14px;
    border-radius: 16px;
  }
`;

export const DetailsHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
`;

export const DetailsTitle = styled.h3`
  color: var(--ink);
  font-size: 1.05rem;
  font-weight: 700;
`;

export const DetailsCloseButton = styled.button`
  width: 32px;
  height: 32px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--muted);
  font-size: 22px;
  line-height: 1;
  cursor: pointer;

  &:hover {
    background: var(--surface);
    color: var(--ink);
  }
`;

export const DetailsDate = styled.p`
  margin: 4px 0 16px;
  color: var(--muted);
  font-size: 0.82rem;
`;

export const ModalHabitsList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

export const ModalHabitItem = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid var(--border);
  border-radius: 12px;
  color: var(--ink);
  font-size: 0.88rem;

  span:last-child {
    min-width: 0;
    overflow-wrap: anywhere;
  }
`;

export const ModalHabitCheck = styled.span`
  width: 24px;
  height: 24px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--purple);
  color: #ffffff;
  font-size: 0.75rem;
`;

export const CompletedHabitsList = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: -8px 0 20px;
`;

export const CompletedHabitTag = styled.span`
  display: inline-flex;
  align-items: center;
  max-width: 220px;
  padding: 5px 10px;
  border-radius: 999px;
  background: var(--lavender);
  color: var(--violet);
  font-size: 0.78rem;
  font-weight: 600;
  line-height: 1.25;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

export const EmptyCompletedHabits = styled.span`
  color: var(--muted);
  font-size: 0.78rem;
`;

export const ChartContainer = styled.div`
  width: 100%;
  min-width: 0;
`;

export const ChartBody = styled.div`
  width: 100%;
  min-width: 0;
`;

export const BarsRow = styled.div`
  display: grid;
  grid-template-columns: repeat(28, minmax(0, 1fr));
  align-items: end;
  gap: clamp(2px, 0.6vw, 8px);
  height: 188px;
  padding-top: 12px;

  @media (max-width: 600px) {
    height: 150px;
    gap: 2px;
  }
`;

export const BarButton = styled.button<{
  heightPercent: number;
  selected: boolean;
}>`
  position: relative;
  width: 100%;
  height: 100%;
  padding: 0;
  border: none;
  background: transparent;
  display: flex;
  align-items: flex-end;
  justify-content: center;

  &::after {
    content: "";
    display: block;
    width: 100%;
    height: ${({ heightPercent }) => `${Math.max(8, Math.min(100, heightPercent))}%`};
    border-radius: 6px 6px 2px 2px;
    background-color: ${({ selected }) => (selected ? "var(--purple)" : "#d8ccfb")};
    box-shadow: ${({ selected }) => (selected ? "0 0 0 2px var(--lavender)" : "none")};
    transition:
      background-color 0.2s ease,
      transform 0.15s ease,
      opacity 0.2s ease;
  }

  &:hover::after {
    background-color: ${({ selected }) => (selected ? "var(--purple-dark)" : "#c4b5fd")};
    transform: translateY(-2px);
  }

  &:focus-visible {
    outline: 2px solid var(--lavender);
    outline-offset: 2px;
    border-radius: 6px;
  }
`;

export const AxisLabelsRow = styled.div`
  display: grid;
  grid-template-columns: repeat(28, minmax(0, 1fr));
  gap: clamp(2px, 0.6vw, 8px);
  min-width: 0;
  overflow: hidden;
  margin-top: 10px;

  @media (max-width: 600px) {
    gap: 2px;
    margin-top: 8px;
  }
`;

export const AxisTickLabel = styled.span<{
  visible: boolean;
  mobileVisible: boolean;
  alignment: "start" | "center" | "end";
}>`
  width: max-content;
  justify-self: ${({ alignment }) =>
    alignment === "start" ? "start" : alignment === "end" ? "end" : "center"};
  color: var(--muted);
  font-size: clamp(0.6rem, 1.2vw, 0.75rem);
  font-weight: 400;
  line-height: 1.2;
  white-space: nowrap;
  text-align: ${({ alignment }) => alignment};
  opacity: ${({ visible }) => (visible ? 1 : 0)};
  user-select: none;

  @media (max-width: 400px) {
    font-size: 0.58rem;
  }

  @media (max-width: 600px) {
    display: ${({ mobileVisible }) => (mobileVisible ? "block" : "none")};
    font-size: 0.62rem;
  }
`;
