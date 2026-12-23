import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";

const spin = keyframes`
  to {
    transform: rotate(360deg);
  }
`;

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

  @media (max-width: 600px) {
    padding: 12px 12px 8px;
    border-radius: 14px;
  }
`;

export const TableGrid = styled.div`
  --day-columns: minmax(0, 1fr) repeat(7, clamp(34px, 5vw, 48px));
  --day-gap: clamp(4px, 1vw, 12px);
  min-width: 0;
`;

export const HeaderRow = styled.div`
  display: grid;
  grid-template-columns: var(--day-columns);
  align-items: center;
  gap: var(--day-gap);
  padding-bottom: 16px;
  border-bottom: 1px solid var(--border);

  @media (max-width: 600px) {
    padding-bottom: 10px;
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
    column-gap: 3px;
    row-gap: 10px;
    padding: 14px 0;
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
    display: grid;
    grid-template-columns: 42px minmax(0, 1fr) 32px;
    gap: 10px;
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

  @media (max-width: 600px) {
    width: 42px;
    height: 42px;
    border-radius: 12px;
  }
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
  min-width: 0;
  padding: 2px 8px;
  border-radius: 999px;
  background-color: var(--lavender);
  color: var(--violet);
  font-size: 0.72rem;
  font-weight: 600;
  line-height: 1.3;
  max-width: 180px;

  @media (max-width: 600px) {
    max-width: min(100%, 150px);
  }
`;

export const DreamTagText = styled.span`
  display: block;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
`;

export const DeleteHabitButton = styled.button`
  flex-shrink: 0;
  margin-left: auto;
  width: 32px;
  height: 32px;
  padding: 0;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: #9ca3af;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;

  @media (max-width: 600px) {
    margin-left: 0;
  }

  &:hover {
    background: #f3f4f6;
    color: #b91c1c;
  }

  &:disabled {
    cursor: wait;
    opacity: 0.6;
  }
`;

export const DeleteSpinner = styled.span`
  width: 14px;
  height: 14px;
  border: 2px solid #d1d5db;
  border-top-color: #6b7280;
  border-radius: 50%;
  animation: ${spin} 0.7s linear infinite;
`;

export const SmallSpinner = styled.span`
  width: 14px;
  height: 14px;
  border: 2px solid rgba(255, 255, 255, 0.55);
  border-top-color: #ffffff;
  border-radius: 50%;
  animation: ${spin} 0.7s linear infinite;
`;

export const ConfirmBackdrop = styled.div`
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

export const ConfirmActions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 10px;

  @media (max-width: 420px) {
    flex-direction: column-reverse;

    button {
      width: 100%;
      min-height: 44px;
    }
  }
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

  @media (max-width: 600px) {
    min-width: 0;
  }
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

  @media (max-width: 600px) {
    width: 100%;
    max-width: 36px;
    min-width: 30px;
    height: 34px;
    font-size: ${({ completed }) => (completed ? "0.9rem" : "0.65rem")};
  }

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

  &:disabled {
    cursor: wait;
    opacity: 0.75;
  }
`;
