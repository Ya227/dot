import styled from "@emotion/styled";

export const Highlight = styled.div`
  display: flex;
  gap: 12px;
  padding: 16px 20px;
  margin: 24px 0;
  background: linear-gradient(110deg, #f9f5ff, #f5f3ff);
  border: 1px solid #e9d5ff;
  border-radius: 14px;
  > span {
    font-size: 22px;
  }
  strong {
    display: block;
    margin-bottom: 4px;
    color: var(--violet);
  }
`;

export const Description = styled.span`
  display: block;
  color: var(--body);
  line-height: 1.5;
  font-size: 13px;
`;

export const Card = styled.article<{ $current: boolean }>`
  display: flex;
  flex-direction: column;
  position: relative;
  border: 1px solid ${(p) => (p.$current ? "#c4b5fd" : "var(--border)")};
  background: ${(p) => (p.$current ? "linear-gradient(180deg,#faf8ff,#fff)" : "var(--page)")};
  border-radius: 16px;
  padding: 20px;
  gap: 8px;
  h4 {
    margin: 0;
    font-size: 18px;
    color: var(--ink);
  }
  ul {
    list-style: none;
    padding: 0;
    margin: 8px 0 14px;
    font-size: 13px;
    line-height: 1.55;
    color: var(--body);
  }
  li + li {
    margin-top: 6px;
  }
`;

export const Badge = styled.span<{ $current: boolean }>`
  position: absolute;
  top: 18px;
  right: 16px;
  padding: 4px 9px;
  border-radius: 16px;
  background: ${(p) => (p.$current ? "var(--lavender)" : "#f3f4f6")};
  color: ${(p) => (p.$current ? "var(--violet)" : "var(--body)")};
  font-size: 11px;
  font-weight: 700;
`;

export const PlanButton = styled.button`
  margin-top: auto;
  padding: 10px 16px;
  background: #f3f4f6;
  color: var(--muted);
  font-weight: 600;
  font-size: 13px;
  border: none;
  border-radius: 10px;
  cursor: not-allowed;
`;

export const Note = styled.div`
  text-align: center;
  font-size: 13px;
  line-height: 1.6;
  color: var(--body);
  padding: 16px 0;
  border-top: 1px solid var(--border);
  small {
    display: block;
    color: var(--muted);
    margin-top: 4px;
  }
`;
