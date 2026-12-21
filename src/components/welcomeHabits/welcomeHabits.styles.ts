import styled from "@emotion/styled";

export const BannerContainer = styled.section`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24px;
  margin-bottom: 40px;

  @media (max-width: 768px) {
    flex-direction: column;
    align-items: flex-start;
    gap: 16px;
    margin-bottom: 24px;
  }
`;

export const TextContent = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

export const Title = styled.h1`
  color: var(--violet);
  font-family: "Plus Jakarta Sans", "Inter", sans-serif;
  font-size: 38px;
  font-weight: 800;
  line-height: 1.2;
  letter-spacing: -0.035em;

  @media (max-width: 600px) {
    font-size: clamp(28px, 8vw, 34px);
  }
`;

export const Subtitle = styled.p`
  color: var(--muted);
  font-size: 1rem;
  font-weight: 400;
  line-height: 1.5;
`;

export const NewHabitButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 12px 24px;
  border: none;
  border-radius: 12px;
  background-color: var(--purple);
  color: #ffffff;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.2;
  white-space: nowrap;
  box-shadow: var(--shadow);
  transition:
    background-color 0.2s ease,
    transform 0.15s ease,
    box-shadow 0.2s ease;

  @media (max-width: 600px) {
    width: 100%;
    min-height: 48px;
    padding: 12px 16px;
  }

  &:hover {
    background-color: var(--purple-dark);
    transform: translateY(-1px);
  }

  &:active {
    transform: translateY(0);
  }

  &:focus-visible {
    outline: 2px solid var(--lavender);
    outline-offset: 2px;
  }
`;
