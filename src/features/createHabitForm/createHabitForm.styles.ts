import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";

const fadeIn = keyframes`
  from {
    opacity: 0;
    transform: translateY(12px) scale(0.98);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
`;

const spin = keyframes`
  to {
    transform: rotate(360deg);
  }
`;

export const ButtonSpinner = styled.span`
  width: 16px;
  height: 16px;
  border: 2px solid rgba(91, 33, 182, 0.25);
  border-top-color: #5b21b6;
  border-radius: 50%;
  animation: ${spin} 0.7s linear infinite;
`;

export const ModalBackdrop = styled.div`
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  overflow-y: auto;
  background: rgba(17, 24, 39, 0.65);

  @media (max-width: 520px) {
    align-items: flex-start;
    padding: 12px;
  }
`;

export const FormContainer = styled.div`
  width: 100%;
  max-width: 640px;
  margin: auto;
  padding: 32px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 24px;
  background: linear-gradient(135deg, #5b21b6 0%, #7749c1 100%);
  box-shadow: 0 10px 30px rgba(91, 33, 182, 0.25);
  color: #ffffff;
  animation: ${fadeIn} 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards;
  max-height: calc(100dvh - 48px);
  overflow-y: auto;

  * {
    box-sizing: border-box;
  }

  @media (max-width: 520px) {
    max-height: calc(100dvh - 24px);
    padding: 20px 16px;
    border-radius: 18px;
  }
`;

export const FormTitle = styled.h2`
  margin: 0 0 8px;
  color: #ffffff;
  font-family: "Plus Jakarta Sans", sans-serif;
  font-size: 24px;
  font-weight: 700;
`;

export const FormSubtitle = styled.p`
  margin: 0 0 28px;
  color: rgba(255, 255, 255, 0.85);
  font-size: 14px;
  line-height: 1.4;

  @media (max-width: 520px) {
    margin-bottom: 20px;
  }
`;

export const StyledForm = styled.form`
  display: flex;
  flex-direction: column;
  gap: 20px;

  @media (max-width: 520px) {
    gap: 16px;
  }
`;

export const FormGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

export const Label = styled.label`
  color: #ffffff;
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.2px;
`;

export const Input = styled.input<{ hasError?: boolean }>`
  width: 100%;
  padding: 12px 16px;
  border: 1px solid ${({ hasError }) => (hasError ? "#f87171" : "rgba(255, 255, 255, 0.4)")};
  border-radius: 12px;
  outline: none;
  background: #6d3abd;
  color: #ffffff;
  font-size: 14px;
  transition: all 0.2s ease;

  &::placeholder {
    color: rgba(255, 255, 255, 0.6);
  }

  &:focus {
    border-color: ${({ hasError }) => (hasError ? "#f87171" : "#ffffff")};
    background: #733dd0;
    box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.15);
  }
`;


export const ErrorMessage = styled.span`
  margin-top: 4px;
  color: #fca5a5;
  font-size: 12px;
  font-weight: 500;
`;

export const FormActions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 8px;

  @media (max-width: 420px) {
    flex-direction: column-reverse;

    button {
      width: 100%;
      min-height: 46px;
    }
  }
`;

export const CancelButton = styled.button`
  padding: 14px 20px;
  border: 1px solid rgba(255, 255, 255, 0.55);
  border-radius: 14px;
  background: transparent;
  color: #ffffff;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color 0.2s ease;

  &:hover {
    background: rgba(255, 255, 255, 0.12);
  }

  &:disabled {
    cursor: wait;
    opacity: 0.55;
  }
`;

export const SubmitButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 14px 24px;
  border: none;
  border-radius: 14px;
  background: #ffffff;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  color: #5b21b6;
  font-size: 15px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.2s ease;

  &:hover {
    transform: translateY(-1px);
    background: #f4f0ff;
    box-shadow: 0 6px 16px rgba(0, 0, 0, 0.15);
  }

  &:active {
    transform: translateY(0);
  }

  &:disabled {
    cursor: wait;
    opacity: 0.72;
    transform: none;
  }
`;
