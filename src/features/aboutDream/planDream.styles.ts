import styled from "@emotion/styled";

export const PlanSection = styled.div`
  background: var(--page);
  border: 1px solid var(--border);
  border-radius: 1.25rem;
  padding: 2rem;
  box-shadow: var(--shadow);
  max-width: 800px;
  margin: 0 auto;
`;

export const PlanSectionHeader = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid var(--border);
  padding-bottom: 1.5rem;
  margin-bottom: 2rem;
`;

export const PlanSectionSubtitle = styled.span`
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  color: var(--purple);
  letter-spacing: 0.16em;
`;

export const PlanSectionTitle = styled.h2`
  font-size: 1.5rem;
  margin: 0;
  color: var(--violet);
`;

export const StepsContainer = styled.div`
  display: flex;
  flex-direction: column;
  gap: 1rem;
`;

export const PlanSummary = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) repeat(3, auto);
  gap: 1.25rem;
  align-items: center;
  padding: 1.25rem 1.5rem;
  margin-bottom: 1.25rem;
  border: 1px solid var(--border);
  border-radius: 1rem;
  background: var(--page);

  @media (max-width: 600px) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.75rem;
    padding: 1rem;

    & > div:first-of-type {
      grid-column: 1 / -1;
    }
  }
`;

export const SummaryLabel = styled.p`
  margin: 0 0 0.25rem;
  color: var(--muted);
  font-size: 0.75rem;
`;

export const SummaryValue = styled.div`
  font-size: 1.4rem;
  font-weight: 800;
  color: var(--violet);
`;

export const SummaryProgressTrack = styled.div`
  height: 8px;
  margin-top: 0.45rem;
  border-radius: 999px;
  background: var(--lavender);
  overflow: hidden;
`;

export const SummaryProgressFill = styled.div<{ width: number }>`
  height: 100%;
  width: ${(props) => props.width}%;
  border-radius: inherit;
  background: var(--purple);
`;

export const SummaryStat = styled.div`
  text-align: center;
`;

export const SummaryStatValue = styled.div`
  font-size: 1.1rem;
  font-weight: 800;
  color: var(--ink);
`;

export const StageCard = styled.section<{ $open: boolean }>`
  border: 1px solid var(--border);
  border-radius: 1rem;
  background: var(--page);
  overflow: hidden;
`;

export const StageHeader = styled.button`
  width: 100%;
  min-height: 68px;
  border: 0;
  background: transparent;
  display: grid;
  grid-template-columns: 20px minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 0.75rem;
  padding: 1rem 1.25rem;
  color: var(--ink);
  cursor: pointer;
  text-align: left;

  @media (max-width: 480px) {
    grid-template-columns: 20px minmax(0, 1fr) auto;
    padding: 0.75rem;
    gap: 0.45rem;
  }
`;

export const StageTitle = styled.span`
  font-weight: 750;
  overflow-wrap: anywhere;
`;

export const StageBadge = styled.span<{ $completed?: boolean }>`
  border-radius: 999px;
  padding: 0.25rem 0.55rem;
  color: ${(props) => (props.$completed ? "#16866f" : "var(--purple-dark)")};
  background: ${(props) => (props.$completed ? "#dff6ef" : "var(--lavender)")};
  font-size: 0.75rem;
  font-weight: 700;

  @media (max-width: 480px) {
    grid-column: 2;
    grid-row: 2;
    justify-self: start;
  }
`;

export const StageProgress = styled.span`
  color: var(--purple);
  font-weight: 800;

  @media (max-width: 480px) {
    grid-column: 3;
    grid-row: 1;
  }
`;

export const StageTasks = styled.div`
  display: flex;
  flex-direction: column;
  border-top: 1px solid var(--border);
`;

export const TaskRow = styled.label`
  display: grid;
  grid-template-columns: 20px minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.75rem;
  min-height: 52px;
  padding: 0.65rem 1.25rem;
  cursor: pointer;

  @media (max-width: 480px) {
    grid-template-columns: 20px minmax(0, 1fr);
    gap: 0.25rem 0.65rem;
    padding: 0.65rem 0.75rem;
  }
`;

export const StageChevron = styled.span<{ $open: boolean }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  flex-shrink: 0;
  color: inherit;
  transition: transform 0.2s ease;
  transform: ${({ $open }) => ($open ? "rotate(90deg)" : "rotate(0deg)")};

  svg {
    width: 18px;
    height: 18px;
    stroke: currentColor;
    stroke-width: 2.5;
    stroke-linecap: round;
    stroke-linejoin: round;
    fill: none;
  }
`;

export const TaskCheckbox = styled.input`
  width: 18px;
  height: 18px;
  accent-color: var(--purple);
`;

export const TaskTitle = styled.span<{ $completed?: boolean }>`
  color: var(--ink);
  font-size: 0.9rem;
  overflow-wrap: anywhere;
  ${(props) => props.$completed && `text-decoration: line-through; color: var(--muted);`}
`;

export const TaskDeadline = styled.span`
  color: var(--muted);
  font-size: 0.75rem;
  white-space: nowrap;

  @media (max-width: 480px) {
    grid-column: 2;
  }
`;

export const EmptyPlan = styled.div`
  padding: 3.5rem 1.5rem;
  text-align: center;
  color: var(--muted);
`;

export const TaskError = styled.p`
  margin: 0 0 0.75rem;
  color: var(--danger, #b42318);
  font-size: 0.875rem;
`;

export const ModalOverlay = styled.div`
  position: fixed;
  inset: 0;
  z-index: 100;
  display: grid;
  place-items: center;
  padding: var(--page-gutter);
  background: rgba(35, 32, 52, 0.35);
`;

export const Modal = styled.div`
  width: min(720px, 100%);
  min-width: 0;
  max-height: calc(100dvh - 2 * var(--page-gutter));
  overflow: auto;
  border-radius: 1.25rem;
  background: var(--page);
  border: 1px solid var(--border);
  box-shadow: 0 24px 70px rgba(35, 32, 52, 0.24);
  padding: clamp(12px, 4vw, 24px);
`;

export const ModalTitle = styled.h2`
  margin: 0 0 1.25rem;
  color: var(--violet);
`;

export const DraftStage = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin-bottom: 1.5rem;
  border: 1px solid var(--border);
  border-radius: 0.75rem;
  padding: 1rem;
`;

export const DraftRow = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) 160px 44px;
  align-items: center;
  gap: 0.75rem;
  margin-top: 0.65rem;

  @media (max-width: 520px) {
    grid-template-columns: minmax(0, 1fr) 44px;
    gap: 0.5rem;

    & > input:first-of-type {
      grid-column: 1 / -1;
    }
  }
`;

export const DraftInput = styled.input`
  width: 100%;
  min-width: 0;
  height: 44px;
  padding: 0 1rem;
  box-sizing: border-box;
  border: 1px solid var(--border);
  border-radius: 0.55rem;
  padding: 0.65rem 0.75rem;
  background: var(--surface);
  color: var(--ink);

  &:focus {
    outline: none;
    border-color: var(--purple);
  }
`;

export const DraftButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  align-self: flex-start;
  margin-top: 0.75rem; /* создаёт отступ от инпута сверху, равный отступу снизу */
  border: 1px solid var(--purple);
  border-radius: 0.55rem;
  background: var(--page);
  color: var(--purple-dark);
  padding: 0.55rem 0.75rem;
  line-height: 1;
  cursor: pointer;
`;

export const DraftRemoveButton = styled.button`
  width: 44px;
  height: 44px;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--border);
  border-radius: 0.75rem;
  background: var(--page);
  color: var(--purple-dark);
  font-size: 1.25rem;
  line-height: 1;
  cursor: pointer;
  flex-shrink: 0;
  box-sizing: border-box;
  transition: all 0.2s ease;

  &:hover {
    border-color: var(--purple);
    background: var(--lavender);
  }
`;

export const ModalActions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
  margin-top: 1.25rem;
  flex-wrap: wrap;
`;

export const DraftStageHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.45rem;
`;

export const DraftStageNumber = styled.span`
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--purple-dark);
  opacity: 0.85;
`;

export const DraftStageTitleInput = styled(DraftInput)`
  width: 100%;
  height: 44px;
  padding: 0 1rem;
  font-weight: 700;
  font-size: 1.02rem;
  margin-bottom: 0.35rem;
  background: color-mix(in srgb, var(--purple) 5%, var(--page));
  border-color: color-mix(in srgb, var(--purple) 40%, transparent);

  &:focus {
    background: var(--page);
  }
`;
