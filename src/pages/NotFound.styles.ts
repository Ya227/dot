import styled from "@emotion/styled";

export const NotFound = styled.main`
  min-height: 100vh;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 24px;
  padding: var(--page-spacing) var(--page-gutter);
  background: var(--surface);
  text-align: center;

  a {
    color: var(--purple-dark);
    font-weight: 600;
  }
`;
