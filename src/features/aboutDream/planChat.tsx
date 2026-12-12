import React, { FormEvent, useEffect, useRef, useState } from "react";

import * as S from "./planChat.styles";
import {
  AiPlanProposal,
  AiPlanDraftStage,
  getApiErrorMessage,
  useConfirmAiPlanMutation,
  useGenerateAiPlanMutation,
  useReviseAiPlanMutation,
} from "../../services/dreamsApi";

interface ChatMessage {
  id: number;
  role: "assistant" | "user";
  text: string;
  plan?: AiPlanDraftStage[];
  proposalId?: string;
  expiresAt?: string;
  confirmed?: boolean;
}

interface PlanChatProps {
  dreamId: string;
  dreamTitle: string;
  hasSavedPlan: boolean;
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

const isProposalExpired = (error: unknown) =>
  typeof error === "object" &&
  error !== null &&
  "data" in error &&
  typeof error.data === "object" &&
  error.data !== null &&
  "code" in error.data &&
  error.data.code === "PLAN_PROPOSAL_EXPIRED";

const isFreeAiDreamLimitReached = (error: unknown) =>
  typeof error === "object" &&
  error !== null &&
  "data" in error &&
  typeof error.data === "object" &&
  error.data !== null &&
  "code" in error.data &&
  error.data.code === "AI_FREE_DREAM_LIMIT_REACHED";

const isPersistedPlan = (value: unknown): value is AiPlanDraftStage[] =>
  Array.isArray(value) &&
  value.every(
    (stage) =>
      typeof stage === "object" &&
      stage !== null &&
      "title" in stage &&
      typeof stage.title === "string" &&
      "tasks" in stage &&
      Array.isArray(stage.tasks) &&
      stage.tasks.every(
        (task) =>
          typeof task === "object" &&
          task !== null &&
          "title" in task &&
          typeof task.title === "string" &&
          "description" in task &&
          (task.description === null || typeof task.description === "string") &&
          "deadline" in task &&
          (task.deadline === null || typeof task.deadline === "string"),
      ),
  );

const isPersistedChatMessage = (value: unknown): value is ChatMessage => {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  const hasProposalFields = "proposalId" in record || "expiresAt" in record;
  const validProposalFields =
    !hasProposalFields ||
    (typeof record.proposalId === "string" &&
      typeof record.expiresAt === "string" &&
      Number.isFinite(Date.parse(record.expiresAt)));

  return (
    typeof record.id === "number" &&
    Number.isInteger(record.id) &&
    (record.role === "assistant" || record.role === "user") &&
    typeof record.text === "string" &&
    (!("plan" in record) || isPersistedPlan(record.plan)) &&
    validProposalFields &&
    (!("confirmed" in record) || typeof record.confirmed === "boolean")
  );
};

export const PlanChat: React.FC<PlanChatProps> = ({
  dreamId,
  dreamTitle,
  hasSavedPlan,
  aiLocked,
  onAiAccessChange,
  visible,
}) => {
  const storageKey = `dot.aiChatHistory.${dreamId}`;
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: 1, role: "assistant", text: getWelcomeMessage(dreamTitle) },
  ]);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [activeProposalId, setActiveProposalId] = useState<string | null>(null);
  const [activeDraftMessageId, setActiveDraftMessageId] = useState<number | null>(null);
  const [savedPlanExists, setSavedPlanExists] = useState(hasSavedPlan);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const nextMessageId = useRef(2);
  const messageEndRef = useRef<HTMLDivElement>(null);
  const [generatePlan] = useGenerateAiPlanMutation();
  const [revisePlan] = useReviseAiPlanMutation();
  const [confirmPlan] = useConfirmAiPlanMutation();

  useEffect(() => {
    try {
      const savedHistory = window.localStorage.getItem(storageKey);
      if (savedHistory) {
        const parsed: unknown = JSON.parse(savedHistory);
        if (!Array.isArray(parsed) || !parsed.every(isPersistedChatMessage)) {
          throw new Error("Saved chat history has an invalid format");
        }
        if (parsed.length > 0) {
          setMessages(parsed);
          nextMessageId.current =
            parsed.reduce((maximum, message) => Math.max(maximum, message.id), 0) + 1;
          const pendingDraft = [...parsed]
            .reverse()
            .find(
              (message) =>
                message.role === "assistant" &&
                Boolean(message.plan) &&
                Boolean(message.proposalId) &&
                !message.confirmed &&
                typeof message.expiresAt === "string" &&
                Date.parse(message.expiresAt) > Date.now(),
            );
          if (pendingDraft?.proposalId) {
            setActiveProposalId(pendingDraft.proposalId);
            setActiveDraftMessageId(pendingDraft.id);
          }
        }
      }
    } catch (error) {
      console.error("Не удалось загрузить историю чата:", error);
      setHistoryError("Не удалось загрузить сохранённую историю чата.");
    } finally {
      setHistoryLoaded(true);
    }
  }, [storageKey]);

  useEffect(() => {
    if (!historyLoaded) return;

    try {
      const persistedMessages: ChatMessage[] = messages.map((message) => {
        const isActiveDraft =
          message.id === activeDraftMessageId &&
          message.proposalId === activeProposalId &&
          !message.confirmed;
        return {
          id: message.id,
          role: message.role,
          text: message.text,
          ...(message.plan ? { plan: message.plan } : {}),
          ...(message.confirmed !== undefined ? { confirmed: message.confirmed } : {}),
          ...(isActiveDraft && message.proposalId && message.expiresAt
            ? { proposalId: message.proposalId, expiresAt: message.expiresAt }
            : {}),
        };
      });
      window.localStorage.setItem(storageKey, JSON.stringify(persistedMessages));
      setHistoryError(null);
    } catch (error) {
      console.error("Не удалось сохранить историю чата:", error);
      setHistoryError("Не удалось сохранить историю чата в этом браузере.");
    }
  }, [activeDraftMessageId, activeProposalId, historyLoaded, messages, storageKey]);

  useEffect(() => {
    setSavedPlanExists(hasSavedPlan);
  }, [hasSavedPlan]);

  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, isGenerating, visible]);

  const appendMessage = (message: Omit<ChatMessage, "id">) => {
    const id = nextMessageId.current;
    nextMessageId.current += 1;
    setMessages((current) => [...current, { ...message, id }]);
    return id;
  };

  const submitMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const instruction = input.trim();
    if (!instruction || !historyLoaded || aiLocked || isGenerating || isConfirming) return;

    appendMessage({ role: "user", text: instruction });
    setInput("");
    setIsGenerating(true);
    let initialProposal: AiPlanProposal | undefined;
    try {
      let proposal: AiPlanProposal;
      if (activeProposalId || savedPlanExists) {
        proposal = await revisePlan({
          dreamId,
          instruction,
          ...(activeProposalId ? { proposalId: activeProposalId } : {}),
        }).unwrap();
      } else {
        initialProposal = await generatePlan(dreamId).unwrap();
        proposal = await revisePlan({
          dreamId,
          instruction,
          proposalId: initialProposal.proposalId,
        }).unwrap();
      }
      const messageId = appendMessage({
        role: "assistant",
        text: "Подготовил предварительный вариант. Как вам? Одобрите план или напишите, какие изменения внести.",
        plan: proposal.plan.stages,
        proposalId: proposal.proposalId,
        expiresAt: proposal.expiresAt,
      });
      setActiveProposalId(proposal.proposalId);
      setActiveDraftMessageId(messageId);
      onAiAccessChange();
    } catch (error) {
      if (initialProposal || isFreeAiDreamLimitReached(error)) {
        onAiAccessChange();
      }
      if (initialProposal) {
        const messageId = appendMessage({
          role: "assistant",
          text: "Предварительный план готов, но не удалось применить к нему ваше сообщение. Его можно оставить или отправить правки ещё раз.",
          plan: initialProposal.plan.stages,
          proposalId: initialProposal.proposalId,
          expiresAt: initialProposal.expiresAt,
        });
        setActiveProposalId(initialProposal.proposalId);
        setActiveDraftMessageId(messageId);
      }
      if (isProposalExpired(error)) {
        setActiveProposalId(null);
        setActiveDraftMessageId(null);
      }
      appendMessage({
        role: "assistant",
        text: getApiErrorMessage(error, "Не удалось подготовить план. Попробуйте ещё раз."),
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const approvePlan = async (proposalId: string, messageId: number) => {
    setIsConfirming(true);
    try {
      await confirmPlan({ dreamId, proposalId }).unwrap();
      setSavedPlanExists(true);
      setMessages((current) =>
        current.map((message) =>
          message.id === messageId ? { ...message, confirmed: true } : message,
        ),
      );
      setActiveProposalId(null);
      setActiveDraftMessageId(null);
      appendMessage({
        role: "assistant",
        text: "План одобрен и сохранён. Он уже доступен во вкладке «План». Если захотите что-то поменять, напишите мне.",
      });
    } catch (error) {
      if (isProposalExpired(error)) {
        setActiveProposalId(null);
        setActiveDraftMessageId(null);
      }
      appendMessage({
        role: "assistant",
        text: getApiErrorMessage(error, "Не удалось сохранить план. Попробуйте ещё раз."),
      });
    } finally {
      setIsConfirming(false);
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
                  ) : message.id === activeDraftMessageId &&
                    activeProposalId === message.proposalId ? (
                    <>
                      <span>
                        План пока не сохранён. Одобрите его или напишите нужные исправления.
                      </span>
                      <S.ConfirmButton
                        type="button"
                        disabled={isConfirming}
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
      {historyError && <S.ChatHint role="alert">{historyError}</S.ChatHint>}
    </S.ChatSection>
  );
};

export default PlanChat;
