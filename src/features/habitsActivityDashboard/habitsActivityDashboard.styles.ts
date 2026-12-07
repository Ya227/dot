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
`;

export const TopHeader = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 24px;
  flex-wrap: wrap;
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
`;

export const BarButton = styled.button<{
  heightPercent: number;
  highlighted: boolean;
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
    background-color: ${({ highlighted, selected }) =>
      selected || highlighted ? "var(--purple)" : "#d8ccfb"};
    box-shadow: ${({ selected }) =>
      selected ? "0 0 0 2px var(--lavender)" : "none"};
    transition:
      background-color 0.2s ease,
      transform 0.15s ease,
      opacity 0.2s ease;
  }

  &:hover::after {
    background-color: ${({ highlighted, selected }) =>
      selected || highlighted ? "var(--purple-dark)" : "#c4b5fd"};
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
  margin-top: 10px;
`;

export const AxisTickLabel = styled.span<{
  visible: boolean;
  alignment: "start" | "center" | "end";
}>`
  color: var(--muted);
  font-size: clamp(0.6rem, 1.2vw, 0.75rem);
  font-weight: 400;
  line-height: 1.2;
  white-space: nowrap;
  text-align: ${({ alignment }) => alignment};
  opacity: ${({ visible }) => (visible ? 1 : 0)};
  user-select: none;
`;