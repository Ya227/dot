import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";

const spin = keyframes`
  to {
    transform: rotate(360deg);
  }
`;

const Spinner = styled.span`
  border-radius: 50%;
  animation: ${spin} 0.7s linear infinite;
`;

export const DeleteSpinner = styled(Spinner)`
  width: 14px;
  height: 14px;
  border: 2px solid #d1d5db;
  border-top-color: #6b7280;
`;

export const SmallSpinner = styled(Spinner)`
  width: 14px;
  height: 14px;
  border: 2px solid rgba(255, 255, 255, 0.55);
  border-top-color: #ffffff;
`;

export const ButtonSpinner = styled(Spinner)`
  width: 16px;
  height: 16px;
  border: 2px solid rgba(91, 33, 182, 0.25);
  border-top-color: #5b21b6;
`;
