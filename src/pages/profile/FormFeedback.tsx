import React from "react";

import styled from "@emotion/styled";
export type Feedback = { type: "error" | "success"; text: string } | null;

const Message = styled.div<{ $error: boolean }>`
  color: ${({ $error }) => ($error ? "#ef4444" : "#22c55e")};
  font-size: 13px;
  margin-bottom: 12px;
`;
export function FormFeedback({ feedback }: { feedback: Feedback }) {
  return feedback ? (
    <Message role="alert" $error={feedback.type === "error"}>
      {feedback.text}
    </Message>
  ) : null;
}
