import styled from "@emotion/styled";

export const ChatSection = styled.section<{ $visible: boolean }>`
  display: ${(props) => (props.$visible ? "flex" : "none")};
  flex-direction: column;
  width: 100%;
  max-width: 800px;
  height: clamp(320px, calc(100dvh - 240px), 680px);
  margin: 0 auto;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 1.25rem;
  background: var(--page);
  box-shadow: var(--shadow);

  @media (max-width: 600px) {
    border-radius: 1rem;
  }
`;

export const ChatHeader = styled.header`
  display: flex;
  align-items: center;
  gap: 0.9rem;
  padding: 1.1rem 1.35rem;
  border-bottom: 1px solid var(--border);
`;

export const ChatAvatar = styled.div`
  display: grid;
  width: 2.7rem;
  height: 2.7rem;
  flex: 0 0 auto;
  place-items: center;
  border-radius: 0.85rem;
  background: var(--lavender);
  color: var(--purple);
  font-size: 1.25rem;
`;

export const ChatHeaderInfo = styled.div`
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 0.2rem;

  strong {
    color: var(--ink);
    font-size: 0.95rem;
  }

  span {
    color: var(--muted);
    font-size: 0.78rem;
  }
`;

export const ChatBody = styled.div`
  display: flex;
  min-height: 0;
  flex: 1;
  flex-direction: column;
  gap: 1rem;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: clamp(12px, 3vw, 24px);
  background: var(--surface);

  & > * {
    flex-shrink: 0;
  }
`;

export const MessageRow = styled.div<{ $user?: boolean }>`
  display: flex;
  justify-content: ${(props) => (props.$user ? "flex-end" : "flex-start")};
`;

export const MessageBubble = styled.div<{ $user?: boolean }>`
  max-width: min(82%, 680px);
  padding: 0.9rem 1rem;
  border: 1px solid ${(props) => (props.$user ? "transparent" : "var(--border)")};
  border-radius: ${(props) => (props.$user ? "1rem 1rem 0.25rem 1rem" : "1rem 1rem 1rem 0.25rem")};
  background: ${(props) => (props.$user ? "var(--purple)" : "var(--page)")};
  color: ${(props) => (props.$user ? "#fff" : "var(--ink)")};
  box-shadow: ${(props) => (props.$user ? "none" : "0 3px 12px rgba(31, 41, 55, 0.04)")};
  font-size: 0.9rem;
  line-height: 1.55;
  overflow-wrap: anywhere;
  white-space: ${(props) => (props.$user ? "pre-wrap" : "normal")};

  a {
    color: inherit;
    text-decoration: underline;
    overflow-wrap: anywhere;
  }
`;

export const MarkdownBody = styled.div`
  min-width: 0;

  p {
    margin: 0.65rem 0;
    white-space: pre-line;
  }

  h1,
  h2,
  h3,
  h4,
  h5,
  h6 {
    margin: 0.9rem 0 0.35rem;
    color: inherit;
    font-family: inherit;
    font-size: 1rem;
    font-weight: 700;
    letter-spacing: normal;
    line-height: 1.4;
  }

  ol,
  ul {
    margin: 0.55rem 0;
    padding-left: 1.4rem;
  }

  li + li {
    margin-top: 0.25rem;
  }

  blockquote {
    margin: 0.7rem 0;
    padding-left: 0.75rem;
    border-left: 3px solid var(--purple);
    color: var(--body);
  }

  code {
    padding: 0.1rem 0.25rem;
    border-radius: 0.25rem;
    background: var(--surface);
    font-size: 0.85em;
  }

  pre {
    margin: 0.65rem 0;
    padding: 0.7rem;
    border: 1px solid var(--border);
    border-radius: 0.5rem;
    background: var(--surface);
    overflow-x: auto;
  }

  pre code {
    padding: 0;
    background: transparent;
  }

  table {
    display: block;
    max-width: 100%;
    margin: 0.65rem 0;
    border-collapse: collapse;
    overflow-x: auto;
  }

  th,
  td {
    padding: 0.35rem 0.55rem;
    border: 1px solid var(--border);
    text-align: left;
  }

  /* Убираем отступ только у первого блока сообщения, пропуская теги стилей. */
  > :first-of-type:not(:not(style) ~ *) {
    margin-top: 0;
  }
  > :last-child {
    margin-bottom: 0;
  }
`;

export const PlanPreview = styled.div`
  width: min(100%, 680px);
  align-self: flex-start;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 1rem;
  background: var(--page);
  box-shadow: 0 6px 20px rgba(91, 33, 182, 0.06);
`;

export const PlanPreviewHeader = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  padding: 1rem 1.1rem;
  border-bottom: 1px solid var(--border);
  background: color-mix(in srgb, var(--purple) 5%, var(--page));

  strong {
    color: var(--violet);
    font-size: 0.95rem;
  }

  span {
    color: var(--muted);
    font-size: 0.72rem;
    white-space: nowrap;
  }
`;

export const PlanStage = styled.section`
  padding: 0.9rem 1.1rem;

  & + & {
    border-top: 1px solid var(--border);
  }

  h3 {
    margin-bottom: 0.55rem;
    color: var(--ink);
    font-size: 0.88rem;
  }
`;

export const PlanTask = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 0.6rem;
  padding: 0.35rem 0;
  color: var(--body);
  font-size: 0.82rem;
  line-height: 1.45;

  &::before {
    width: 0.45rem;
    height: 0.45rem;
    flex: 0 0 auto;
    margin-top: 0.35rem;
    border-radius: 50%;
    background: var(--purple);
    content: "";
  }
`;

export const TaskContent = styled.div`
  min-width: 0;
  flex: 1;

  p {
    margin-top: 0.15rem;
    color: var(--muted);
    font-size: 0.76rem;
  }
`;

export const TaskDeadline = styled.time`
  flex: 0 0 auto;
  color: var(--muted);
  font-size: 0.72rem;
`;

export const PlanActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.9rem 1.1rem;
  border-top: 1px solid var(--border);

  span {
    color: var(--muted);
    font-size: 0.75rem;
  }
`;

export const ConfirmButton = styled.button`
  min-height: 2.5rem;
  padding: 0.6rem 0.9rem;
  border: 0;
  border-radius: 0.65rem;
  background: var(--purple);
  color: #fff;
  font-size: 0.82rem;
  font-weight: 700;
  transition: background 0.2s ease;

  &:hover:not(:disabled) {
    background: var(--purple-dark);
  }

  &:disabled {
    cursor: wait;
    opacity: 0.65;
  }
`;

export const ChatForm = styled.form`
  display: flex;
  align-items: flex-end;
  gap: 0.75rem;
  padding: 1rem 1.1rem;
  border-top: 1px solid var(--border);
  background: var(--page);
`;

export const ChatInput = styled.textarea`
  width: 100%;
  min-width: 0;
  min-height: 48px;
  max-height: 160px;
  resize: vertical;
  padding: 0.75rem 0.85rem;
  border: 1px solid var(--border);
  border-radius: 0.75rem;
  outline: none;
  background: var(--surface);
  color: var(--ink);
  font: inherit;
  font-size: 0.88rem;
  line-height: 1.4;

  &:focus {
    border-color: var(--purple);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--purple) 12%, transparent);
  }

  &:disabled {
    opacity: 0.65;
  }
`;

export const SendButton = styled.button`
  display: grid;
  width: 48px;
  height: 48px;
  flex: 0 0 auto;
  place-items: center;
  border: 0;
  border-radius: 0.75rem;
  background: var(--purple);
  color: #fff;
  font-size: 1.2rem;
  transition: background 0.2s ease;

  &:hover:not(:disabled) {
    background: var(--purple-dark);
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.5;
  }
`;

export const TypingMessage = styled.div`
  color: var(--muted);
  font-size: 0.82rem;
  font-style: italic;
`;

export const ChatHint = styled.p`
  padding: 0 1.1rem 0.85rem;
  background: var(--page);
  color: var(--muted);
  font-size: 0.7rem;
`;

export const MobileHide = styled.span`
  color: var(--success);

  @media (max-width: 600px) {
    display: none;
  }
`;
