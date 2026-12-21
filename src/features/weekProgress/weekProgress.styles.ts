import styled from "@emotion/styled";

export const WeekContainer = styled.div`
  background: var(--page);
  border: 1px solid var(--border);
  border-radius: 20px;
  padding: clamp(14px, 3vw, 20px);
  display: flex;
  flex-direction: column;
  gap: 16px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.02);
  width: 100%;
  max-width: 360px;

  @media (max-width: 700px) {
    display: none;
  }
`;

export const MobileWeekCard = styled(WeekContainer)`
  display: none;

  @media (max-width: 700px) {
    display: flex;
  }
`;

export const MobileWeekButton = styled.button`
  display: none;

  @media (max-width: 700px) {
    position: fixed;
    right: 18px;
    bottom: 84px;
    z-index: 900;
    width: 52px;
    height: 52px;
    padding: 0;
    border: 1px solid var(--border);
    border-radius: 17px;
    background: var(--page);
    color: var(--violet);
    box-shadow: 0 6px 20px rgba(91, 33, 182, 0.18);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
  }

  svg {
    width: 23px;
    height: 23px;
  }
`;

export const MobileWeekBackdrop = styled.div`
  display: none;

  @media (max-width: 700px) {
    position: fixed;
    inset: 0;
    z-index: 1200;
    padding: 24px;
    background: rgba(17, 24, 39, 0.48);
    backdrop-filter: blur(2px);
    align-items: center;
    justify-content: center;
    display: flex;
  }
`;

export const MobileWeekDialog = styled.div`
  width: min(360px, 100%);
  position: relative;
`;

export const MobileWeekClose = styled.button`
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 1;
  width: 32px;
  height: 32px;
  border: none;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.9);
  color: var(--muted);
  font-size: 22px;
  line-height: 1;
  cursor: pointer;
`;

export const HeaderRow = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
`;

export const Title = styled.h4`
  font-size: 16px;
  font-weight: 700;
  color: var(--ink);
  margin: 0;
  font-family: "Plus Jakarta Sans", sans-serif;
`;

export const DateRange = styled.span`
  font-size: 12px;
  color: var(--muted);
`;

export const DaysGrid = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 4px 0;
`;

export const DayItem = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
`;

export const DayLabel = styled.span`
  font-size: 11px;
  font-weight: 600;
  color: var(--muted);
  text-transform: uppercase;
`;

export const DayCircle = styled.div<{ completed?: boolean; active?: boolean }>`
  width: clamp(26px, 8vw, 32px);
  height: clamp(26px, 8vw, 32px);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 600;

  /* Если день выполнен (галочка) */
  background-color: ${(props) => (props.completed ? "var(--purple)" : "transparent")};
  color: ${(props) => (props.completed ? "#ffffff" : "var(--ink)")};
  border: ${(props) => (props.completed ? "none" : "1px solid var(--border)")};

  /* Если это текущий/активный день со схемой числа */
  ${(props) =>
    props.active &&
    `
    border-color: var(--purple);
    color: var(--purple);
    background-color: var(--lavender);
  `}

  svg {
    width: 14px;
    height: 14px;
    stroke: #ffffff;
    stroke-width: 3;
  }
`;

export const Divider = styled.hr`
  border: none;
  height: 1px;
  background-color: var(--border);
  margin: 0;
`;

export const FooterInfo = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

export const StepsTitle = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 700;
  color: var(--ink);

  svg {
    width: 16px;
    height: 16px;
    stroke: var(--success);
  }
`;

export const StepsSubtitle = styled.span`
  font-size: 12px;
  color: var(--success);
`;
