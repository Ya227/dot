import styled from "@emotion/styled";

export const ModalBackdrop = styled.div`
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

export const ConfirmDialog = styled.div`
  width: min(480px, 100%);
  padding: 28px;
  border: 1px solid var(--border);
  border-radius: 20px;
  background: var(--page);
  box-shadow: 0 20px 50px rgba(91, 33, 182, 0.22);
`;

export const ConfirmActions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 10px;
`;

export const ConfirmTitle = styled.h2`
  margin: 0 0 10px;
  color: var(--ink);
  font-size: 1.12rem;
  font-weight: 700;
`;

export const ConfirmText = styled.p`
  margin: 0 0 24px;
  color: var(--body);
  line-height: 1.5;
`;

export const ConfirmCancelButton = styled.button`
  padding: 10px 16px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--page);
  color: var(--ink);
  font-weight: 600;
  cursor: pointer;
`;

export const ConfirmDeleteButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-width: 96px;
  padding: 10px 16px;
  border: none;
  border-radius: 10px;
  background: var(--purple);
  color: #ffffff;
  font-weight: 700;
  cursor: pointer;

  &:disabled {
    cursor: wait;
    opacity: 0.75;
  }
`;

export const HabitDialog = styled(ConfirmDialog)`
  animation: fade-in 0.18s ease-out;

  @keyframes fade-in {
    from {
      opacity: 0;
      transform: translateY(8px) scale(0.98);
    }
  }

  @media (max-width: 520px) {
    padding: 22px 18px;
    border-radius: 16px;
  }
`;

export const HabitActions = styled(ConfirmActions)`
  @media (max-width: 420px) {
    flex-direction: column-reverse;

    button {
      width: 100%;
      min-height: 44px;
    }
  }
`;

export const DreamBackdrop = styled(ModalBackdrop)`
  padding: var(--page-gutter);
`;
