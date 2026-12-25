import { FormEvent, useEffect, useRef, useState } from "react";

import { features } from "../../../brojs";
import { getApiErrorMessage } from "../../../services/apiError";
import {
  ChatMessage,
  useConfirmChatPlanMutation,
  useGetDreamChatQuery,
  useImportChatHistoryMutation,
  useSendChatMessageMutation,
} from "../../../services/dreamsApi";
import { logAboutDreamError } from "../aboutDreamLogger";

export interface PlanChatProps {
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

export function usePlanChat({
  dreamId,
  dreamTitle,
  aiLocked,
  onAiAccessChange,
  visible,
}: PlanChatProps) {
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
      logAboutDreamError("Chat", "Получен некорректный ответ истории чата", {
        dreamId,
        invalidMessageCount,
      });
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

  return {
    history,
    isError,
    refetch,
    messages,
    isGenerating,
    isConfirming,
    approvePlan,
    messageEndRef,
    submitMessage,
    input,
    setInput,
    historyLoaded,
    hasInvalidHistory,
    requestError,
    validHistory,
    migrationState,
    setMigrationState,
  };
}
