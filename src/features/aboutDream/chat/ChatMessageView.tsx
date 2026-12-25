import React from "react";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { features } from "../../../brojs";
import * as S from "../planChat.styles";

import type { ChatMessage } from "../../../services/dreamsApi";
const renderMessage = (text: string) =>
  text.split(/(https:\/\/[^\s<>"]+)/g).map((part, index) =>
    part.startsWith("https://") ? (
      <a key={index} href={part} target="_blank" rel="noopener noreferrer">
        {part}
      </a>
    ) : (
      part
    ),
  );

const formatDeadline = (deadline: string | null) => {
  if (!deadline) return null;
  const date = new Date(`${deadline.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
};

interface MessageProps {
  message: ChatMessage;
  isConfirming: boolean;
  isGenerating: boolean;
  approvePlan: (proposalId: string, messageId: string) => Promise<void>;
}
export function ChatMessageView({
  message,
  isGenerating,
  isConfirming,
  approvePlan,
}: MessageProps) {
  return (
    <>
      {" "}
      <S.MessageRow $user={message.role === "user"}>
        <S.MessageBubble $user={message.role === "user"}>
          {message.role === "assistant" ? (
            <S.MarkdownBody>
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                skipHtml
                disallowedElements={["img"]}
                components={{
                  a: ({ href, children }) =>
                    href && /^https?:\/\//i.test(href) ? (
                      <a href={href} target="_blank" rel="noopener noreferrer">
                        {children}
                      </a>
                    ) : (
                      <span>{children}</span>
                    ),
                }}
              >
                {message.text}
              </ReactMarkdown>
            </S.MarkdownBody>
          ) : (
            renderMessage(message.text)
          )}
        </S.MessageBubble>
      </S.MessageRow>
      {Array.isArray(message.plan) && (features.habits || message.plan.length > 0) && (
        <S.PlanPreview>
          <S.PlanPreviewHeader>
            <strong>{message.plan.length ? "Предварительный план" : "Ежедневные привычки"}</strong>
          </S.PlanPreviewHeader>
          {message.plan.map((stage, stageIndex) => (
            <S.PlanStage key={`${message.id}-${stageIndex}`}>
              <h3>
                {stageIndex + 1}. {stage.title}
              </h3>
              {(Array.isArray(stage.tasks) ? stage.tasks : []).map((task, taskIndex) => {
                const deadline = formatDeadline(task.deadline);
                return (
                  <S.PlanTask key={`${message.id}-${stageIndex}-${taskIndex}`}>
                    <S.TaskContent>
                      <span>{task.title}</span>
                      {task.description && <p>{task.description}</p>}
                    </S.TaskContent>
                    {deadline && <S.TaskDeadline>{deadline}</S.TaskDeadline>}
                  </S.PlanTask>
                );
              })}
            </S.PlanStage>
          ))}
          {features.habits && Array.isArray(message.habits) && message.habits.length ? (
            <S.PlanStage>
              {message.plan.length > 0 && <h3>Ежедневные привычки</h3>}
              {message.habits.map((habit) => (
                <S.PlanTask key={habit}>
                  <S.TaskContent>{habit}</S.TaskContent>
                </S.PlanTask>
              ))}
            </S.PlanStage>
          ) : null}
          <S.PlanActions>
            {message.confirmed ? (
              <span>
                {message.plan.length
                  ? "План сохранён и доступен во вкладке «План»"
                  : "Сохранено в разделе «Привычки»"}
              </span>
            ) : !features.habits && message.habits?.length ? (
              <span>Для сохранения попросите ИИ составить план только из этапов и задач.</span>
            ) : message.proposalId &&
              message.expiresAt &&
              Date.parse(message.expiresAt) > Date.now() ? (
              <>
                <span>
                  {!message.plan.length
                    ? "Привычки будут связаны с этой мечтой."
                    : message.habits?.length
                      ? "При одобрении плана привычки добавятся в раздел «Привычки»."
                      : "План пока не сохранён. Одобрите его или напишите нужные исправления."}
                </span>
                <S.ConfirmButton
                  type="button"
                  disabled={isConfirming || isGenerating}
                  onClick={() =>
                    message.proposalId && void approvePlan(message.proposalId, message.id)
                  }
                >
                  {isConfirming
                    ? "Сохраняем..."
                    : message.plan.length
                      ? "Одобрить план"
                      : "Добавить привычки"}
                </S.ConfirmButton>
              </>
            ) : (
              <span>Предыдущий вариант</span>
            )}
          </S.PlanActions>
        </S.PlanPreview>
      )}
    </>
  );
}
