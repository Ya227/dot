import styled from "@emotion/styled";

export const AiBadge = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 0.2rem;
  margin-left: 0.5rem;
  padding: 0.1rem 0.45rem;
  border-radius: 999px;
  font-size: 0.68rem;
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: 0.03em;
  vertical-align: middle;
  text-decoration: none;
  color: var(--purple-dark);
  background: color-mix(in srgb, var(--purple) 14%, transparent);
  border: 1px solid color-mix(in srgb, var(--purple) 35%, transparent);

  &::before {
    content: "✦";
    font-size: 0.62rem;
  }
`;
