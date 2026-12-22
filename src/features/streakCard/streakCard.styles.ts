import { keyframes } from "@emotion/react";
import styled from "@emotion/styled";

const flamePulse = keyframes`
  0%, 100% {
    transform: translateY(0) scale(1) rotate(-1deg);
  }
  35% {
    transform: translateY(-2px) scale(1.08, 1.12) rotate(2deg);
  }
  65% {
    transform: translateY(1px) scale(0.96, 1.04) rotate(-2deg);
  }
`;

const flameGlow = keyframes`
  0%, 100% {
    box-shadow:
      0 2px 8px rgba(245, 158, 11, 0.12),
      0 0 0 0 rgba(245, 158, 11, 0);
  }
  50% {
    box-shadow:
      0 4px 14px rgba(245, 158, 11, 0.22),
      0 0 18px 4px rgba(245, 158, 11, 0.16);
  }
`;

export const StreakContainer = styled.div`
  /* Нежный теплый градиентный фон для всей карточки */
  background: linear-gradient(135deg, #fffbf5 0%, #fff5eb 100%);
  border: 1px solid #fde6cc; /* Мягкая оранжевая граница */
  border-radius: 20px;
  padding: 20px;
  display: flex;
  align-items: center;
  gap: 16px;
  box-shadow: 0 4px 20px rgba(245, 158, 11, 0.06);
  width: 100%;
  max-width: 360px;

  @media (max-width: 700px) {
    display: none;
  }
`;

export const MobileStreakCard = styled(StreakContainer)`
  display: none;

  @media (max-width: 700px) {
    display: flex;
  }
`;

export const MobileStreakButton = styled.button`
  display: none;

  @media (max-width: 700px) {
    position: fixed;
    right: 18px;
    bottom: 22px;
    z-index: 900;
    width: 52px;
    height: 52px;
    padding: 0;
    border: 1px solid #fde6cc;
    border-radius: 17px;
    background: linear-gradient(135deg, #fffbf5 0%, #fff5eb 100%);
    color: var(--warning);
    box-shadow: 0 6px 20px rgba(245, 158, 11, 0.24);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
  }

  svg {
    width: 25px;
    height: 25px;
  }
`;

export const MobileStreakBackdrop = styled.div`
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

export const MobileStreakDialog = styled.div`
  width: min(360px, 100%);
  position: relative;
`;

export const MobileStreakClose = styled.button`
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 1;
  width: 32px;
  height: 32px;
  border: none;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.8);
  color: var(--muted);
  font-size: 22px;
  line-height: 1;
  cursor: pointer;
`;

export const IconWrapper = styled.div`
  width: 48px;
  height: 48px;
  border-radius: 14px;
  background-color: #ffffff; /* Белый фон под иконкой для контраста */
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: var(--warning);
  animation: ${flameGlow} 1.8s ease-in-out infinite;

  svg {
    transform-origin: 50% 82%;
    animation: ${flamePulse} 1.35s ease-in-out infinite;
  }

  @media (prefers-reduced-motion: reduce) {
    animation: none;

    svg {
      animation: none;
    }
  }
`;

export const ContentWrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

export const Subtitle = styled.span`
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--warning);
  font-family: "Plus Jakarta Sans", sans-serif;
`;

export const Title = styled.h4`
  font-size: 18px;
  font-weight: 700;
  color: var(--ink);
  margin: 0;
  font-family: "Plus Jakarta Sans", sans-serif;
`;

export const Description = styled.p`
  font-size: 13px;
  color: var(--muted);
  margin: 0;
`;
