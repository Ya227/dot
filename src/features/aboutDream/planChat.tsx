import React, { FormEvent, useEffect, useRef, useState } from "react";

import * as S from "./planChat.styles";
import {
  ChatMessage,
  getApiErrorMessage,
  useConfirmChatPlanMutation,
  useGetDreamChatQuery,
  useImportChatHistoryMutation,
  useSendChatMessageMutation,
} from "../../services/dreamsApi";

interface PlanChatProps {
  dreamId: string;
  dreamTitle: string;
  aiLocked: boolean;
  onAiAccessChange: () => void;
  visible: boolean;
}

const getWelcomeMessage = (dreamTitle: string) =>
  `Привет! Я помогу превратить мечту «${dreamTitle}» в понятный план. Расскажите, чего хотите достичь, к какому сроку и какие ограничения важно учесть.`;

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
    refetch,
  } = useGetDreamChatQuery(dreamId, {
    skip: !visible,
    refetchOnMountOrArgChange: true,
  });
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
    history !== undefined && migrationState !== "waiting" && migrationState !== "running";
  const messages: ChatMessage[] = [
    { id: "welcome", role: "assistant", text: getWelcomeMessage(dreamTitle) },
    ...(history ?? []),
    ...(pendingMessage ? [{ id: "pending", role: "user" as const, text: pendingMessage }] : []),
  ];
  const activeDraft = history?.find(
    (message) =>
      message.proposalId && message.expiresAt && Date.parse(message.expiresAt) > Date.now(),
  );

  useEffect(() => {
    if (!visible || history === undefined || migrationState !== "waiting") return;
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
      } catch {
        setMigrationState("error");
      }
    };
    void migrate();
  }, [dreamId, history, importHistory, migrationState, visible]);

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
      onAiAccessChange();
    } catch (error) {
      setRequestError(
        getApiErrorMessage(error, "Не удалось отправить сообщение. Попробуйте ещё раз."),
      );
    } finally {
      setPendingMessage(null);
    }
  };

  const approvePlan = async (proposalId: string, messageId: string) => {
    setRequestError(null);
    try {
      await confirmPlan({ dreamId, proposalId, messageId }).unwrap();
    } catch (error) {
      setRequestError(getApiErrorMessage(error, "Не удалось сохранить план. Попробуйте ещё раз."));
    }
  };

  return (
    <S.ChatSection $visible={visible} aria-label={`Чат о мечте «${dreamTitle}»`}>
      <S.ChatHeader>
        <S.ChatAvatar aria-hidden="true">✦</S.ChatAvatar>
        <S.ChatHeaderInfo>
          <strong>Dot — помощник по мечте</strong>
          <span>Обсудите и составьте план для вашей мечты «{dreamTitle}»</span>
        </S.ChatHeaderInfo>
        <S.MobileHide aria-hidden="true">● На связи</S.MobileHide>
      </S.ChatHeader>

      <S.ChatBody aria-live="polite">
        {history === undefined && !isError && <S.TypingMessage>Загружаю историю...</S.TypingMessage>}
        {messages.map((message) => (
          <React.Fragment key={message.id}>
            <S.MessageRow $user={message.role === "user"}>
              <S.MessageBubble $user={message.role === "user"}>{message.text}</S.MessageBubble>
            </S.MessageRow>
            {message.plan && (
              <S.PlanPreview>
                <S.PlanPreviewHeader>
                  <strong>Предварительный план</strong>
                </S.PlanPreviewHeader>
                {message.plan.map((stage, stageIndex) => (
                  <S.PlanStage key={`${message.id}-${stageIndex}`}>
                    <h3>
                      {stageIndex + 1}. {stage.title}
                    </h3>
                    {stage.tasks.map((task, taskIndex) => {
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
                <S.PlanActions>
                  {message.confirmed ? (
                    <span>План сохранён и доступен во вкладке «План»</span>
                  ) : message.id === activeDraft?.id ? (
                    <>
                      <span>
                        План пока не сохранён. Одобрите его или напишите нужные исправления.
                      </span>
                      <S.ConfirmButton
                        type="button"
                        disabled={isConfirming || isGenerating}
                        onClick={() =>
                          message.proposalId && void approvePlan(message.proposalId, message.id)
                        }
                      >
                        {isConfirming ? "Сохраняем..." : "Одобрить план"}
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
        {isGenerating && <S.TypingMessage>Составляю план...</S.TypingMessage>}
        <div ref={messageEndRef} />
      </S.ChatBody>

      <S.ChatForm onSubmit={(event) => void submitMessage(event)}>
        <S.ChatInput
          aria-label="Ваше сообщение"
          placeholder="Расскажите подробнее о мечте или напишите, какие изменения внести в план..."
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
          ? "Бесплатный ИИ уже используется для другой мечты. Оформите Pro, чтобы продолжить создавать планы с ИИ."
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
      {requestError && <S.ChatHint role="alert">{requestError}</S.ChatHint>}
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
