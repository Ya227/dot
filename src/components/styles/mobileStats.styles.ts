import { css } from "@emotion/react";
import styled from "@emotion/styled";

export const mobileCard = css`
  display: none;
  @media (max-width: 700px) {
    display: flex;
  }
`;

export const MobileButton = styled.button`
  display: none;
  @media (max-width: 700px) {
    position: fixed;
    right: 18px;
    z-index: 900;
    width: 52px;
    height: 52px;
    padding: 0;
    border-radius: 17px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
  }
`;

export const MobileBackdrop = styled.div`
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

export const MobileDialog = styled.div`
  width: min(360px, 100%);
  position: relative;
`;

export const MobileClose = styled.button`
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
