import React, { FormEvent, useEffect, useRef, useState } from "react";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import * as S from "./planChat.styles";
import { PlanSectionSubtitle, PlanSectionTitle } from "./planDream.styles";
import { features } from "../../brojs";
import {
  ChatMessage,
  getApiErrorMessage,
  useConfirmChatPlanMutation,
  useGetDreamChatQuery,
  useImportChatHistoryMutation,
  useSendChatMessageMutation,
} from "../../services/dreamsApi";
import { logAboutDreamError } from "./aboutDreamLogger";

interface PlanChatProps {
  dreamId: string;
  dreamTitle: string;
  aiLocked: boolean;
  onAiAccessChange: () => void;
  visible: boolean;
}

const getWelcomeMessage = (dreamTitle: string) =>
  features.resources
    ? `Привет! Помогу с мечтой «${dreamTitle}». Можете попросить составить план, задать вопрос или найти необходимые материалы и товары.`
    : `Привет! Помогу с мечтой «${dreamTitle}». Можете попросить составить план или задать вопрос.`;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isNullableString = (value: unknown) => value === null || typeof value === "string";

const isPlanStage = (value: unknown): boolean =>
  isRecord(value) &&
  typeof value.title === "string" &&
  Array.isArray(value.tasks) &&
  value.tasks.every(
    (task) =>
      isRecord(task) &&
      typeof task.title === "string" &&
      isNullableString(task.description) &&
      isNullableString(task.deadline),
  );

const isChatMessage = (value: unknown): value is ChatMessage =>
  isRecord(value) &&
  typeof value.id === "string" &&
  (value.role === "assistant" || value.role === "user") &&
  typeof value.text === "string" &&
  (value.plan === undefined || (Array.isArray(value.plan) && value.plan.every(isPlanStage))) &&
  (value.habits === undefined ||
    (Array.isArray(value.habits) && value.habits.every((habit) => typeof habit === "string"))) &&
  (value.proposalId === undefined || typeof value.proposalId === "string") &&
  (value.expiresAt === undefined || typeof value.expiresAt === "string") &&
  (value.confirmed === undefined || typeof value.confirmed === "boolean");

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

export const PlanChat: React.FC<PlanChatProps> = ({
  dreamId,
  dreamTitle,
  aiLocked,
  onAiAccessChange,
  visible,
}) => {
  const {
    currentData: history,
    isError,
    error,
    refetch,
  } = useGetDreamChatQuery(dreamId, {
    skip: !visible,
    refetchOnMountOrArgChange: true,
  });
  const historyIsArray = Array.isArray(history);
  const validHistory = historyIsArray ? history.filter(isChatMessage) : [];
  const invalidMessageCount = historyIsArray ? history.length - validHistory.length : 0;
  const hasInvalidHistory = history !== undefined && (!historyIsArray || invalidMessageCount > 0);
  const [sendMessage, { isLoading: isGenerating }] = useSendChatMessageMutation();
  const [confirmPlan, { isLoading: isConfirming }] = useConfirmChatPlanMutation();
  const [importHistory] = useImportChatHistoryMutation();
  const [migrationState, setMigrationState] = useState<"waiting" | "running" | "done" | "error">(
    "waiting",
  );
  const [input, setInput] = useState("");
  const [pendingMessage, setPendingMessage] = useState<string | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);
  const messageEndRef = useRef<HTMLDivElement>(null);
  const historyLoaded =
    historyIsArray && migrationState !== "waiting" && migrationState !== "running";
  const messages: ChatMessage[] = [
    { id: "welcome", role: "assistant", text: getWelcomeMessage(dreamTitle) },
    ...validHistory,
    ...(pendingMessage ? [{ id: "pending", role: "user" as const, text: pendingMessage }] : []),
  ];

  useEffect(() => {
    if (isError) {
      logAboutDreamError(
        "Chat",
        "Не удалось загрузить историю чата",
        { dreamId, dreamTitle },
        error,
      );
    }
  }, [dreamId, dreamTitle, error, isError]);

  useEffect(() => {
    if (hasInvalidHistory) {
      logAboutDreamError(
        "Chat",
        "Получен некорректный ответ истории чата",
        { dreamId, invalidMessageCount },
      );
    }
  }, [dreamId, hasInvalidHistory, invalidMessageCount]);

  useEffect(() => {
    if (!visible || !historyIsArray || migrationState !== "waiting") return;
    if (history.length > 0) {
      setMigrationState("done");
      return;
    }
    const storageKey = `dot.aiChatHistory.${dreamId}`;
    const migrate = async () => {
      try {
        const stored = window.localStorage.getItem(storageKey);
        if (!stored) {
          setMigrationState("done");
          return;
        }
        const parsed: unknown = JSON.parse(stored);
        if (!Array.isArray(parsed)) throw new Error("Invalid legacy history");
        const previousMessages = parsed.filter((message) => message?.id !== 1);
        setMigrationState("running");
        if (previousMessages.length)
          await importHistory({ dreamId, messages: previousMessages }).unwrap();
        window.localStorage.removeItem(storageKey);
        setMigrationState("done");
      } catch (error) {
        logAboutDreamError(
          "Chat",
          "Не удалось перенести прежнюю переписку",
          { dreamId, storageKey },
          error,
        );
        setMigrationState("error");
      }
    };
    void migrate();
  }, [dreamId, history, historyIsArray, importHistory, migrationState, visible]);

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [history, pendingMessage, isGenerating, visible]);

  const submitMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const instruction = input.trim();
    if (!instruction || !historyLoaded || aiLocked || isGenerating || isConfirming) return;
    setInput("");
    setPendingMessage(instruction);
    setRequestError(null);
    try {
      await sendMessage({ dreamId, instruction }).unwrap();
    } catch (error) {
      logAboutDreamError(
        "Chat",
        "Не удалось отправить сообщение",
        { dreamId, instructionLength: instruction.length },
        error,
      );
      setRequestError(
        getApiErrorMessage(error, "Не удалось отправить сообщение. Попробуйте ещё раз."),
      );
    } finally {
      setPendingMessage(null);
      onAiAccessChange();
    }
  };

  const approvePlan = async (proposalId: string, messageId: string) => {
    setRequestError(null);
    try {
      await confirmPlan({ dreamId, proposalId, messageId }).unwrap();
    } catch (error) {
      logAboutDreamError(
        "Chat",
        "Не удалось подтвердить план",
        { dreamId, proposalId, messageId },
        error,
      );
      setRequestError(getApiErrorMessage(error, "Не удалось сохранить план. Попробуйте ещё раз."));
    }
  };

  return (
    <S.ChatSection $visible={visible} aria-label={`Чат о мечте «${dreamTitle}»`}>
      <S.ChatHeader>
        <S.ChatAvatar aria-hidden="true">✦</S.ChatAvatar>
        <S.ChatHeaderInfo>
          <strong>Dot — помощник по мечте</strong>
          <span>
            Обсудите мечту «{dreamTitle}»{features.resources && ", найдите ресурсы"} и составьте план
          </span>
        </S.ChatHeaderInfo>
        <S.MobileHide aria-hidden="true">● На связи</S.MobileHide>
      </S.ChatHeader>

      <S.ChatBody aria-live="polite">
        {history === undefined && !isError && (
          <S.TypingMessage>Загружаю историю...</S.TypingMessage>
        )}
        {messages.map((message) => (
          <React.Fragment key={message.id}>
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
                  <strong>
                    {message.plan.length ? "Предварительный план" : "Ежедневные привычки"}
                  </strong>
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
          </React.Fragment>
        ))}
        {isGenerating && <S.TypingMessage>Готовлю ответ...</S.TypingMessage>}
        <div ref={messageEndRef} />
      </S.ChatBody>

      <S.ChatForm onSubmit={(event) => void submitMessage(event)}>
        <S.ChatInput
          aria-label="Ваше сообщение"
          placeholder={
            features.resources
              ? "Задайте вопрос, попросите найти ресурсы или составить план..."
              : "Задайте вопрос или попросите составить план..."
          }
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
          disabled={!historyLoaded || aiLocked || isGenerating || isConfirming}
          maxLength={2000}
          rows={2}
        />
        <S.SendButton
          type="submit"
          aria-label="Отправить сообщение"
          disabled={!historyLoaded || aiLocked || !input.trim() || isGenerating || isConfirming}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 19V5" />
            <path d="m5 12 7-7 7 7" />
          </svg>
        </S.SendButton>
      </S.ChatForm>
      <S.ChatHint>
        {aiLocked
          ? "Бесплатный ИИ уже используется для другой мечты. Оформите Pro, чтобы продолжить общение с ИИ."
          : "Enter — отправить, Shift + Enter — новая строка. План сохраняется только после одобрения."}
      </S.ChatHint>
      {isError && (
        <S.ChatHint role="alert">
          Не удалось загрузить историю чата.{" "}
          <button type="button" onClick={() => void refetch()}>
            Повторить
          </button>
        </S.ChatHint>
      )}
      {hasInvalidHistory && (
        <S.ChatHint role="alert">
          История чата пришла в неполном формате. Некорректные сообщения скрыты.{" "}
          <button type="button" onClick={() => void refetch()}>
            Загрузить ещё раз
          </button>
        </S.ChatHint>
      )}
      {requestError && validHistory[validHistory.length - 1]?.text !== requestError && (
        <S.ChatHint role="alert">{requestError}</S.ChatHint>
      )}
      {migrationState === "error" && (
        <S.ChatHint role="alert">
          Не удалось перенести прежнюю переписку из браузера.{" "}
          <button type="button" onClick={() => setMigrationState("waiting")}>
            Повторить перенос
          </button>
        </S.ChatHint>
      )}
    </S.ChatSection>
  );
};

export default PlanChat;
