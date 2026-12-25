import React from "react";

import { ChatMessageView } from "./chat/ChatMessageView";
import { usePlanChat, PlanChatProps } from "./chat/usePlanChat";
import * as S from "./planChat.styles";
import { features } from "../../brojs";

export const PlanChat: React.FC<PlanChatProps> = (props) => {
  const { dreamTitle, aiLocked, visible } = props;
  const {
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
  } = usePlanChat(props);
  return (
    <S.ChatSection $visible={visible} aria-label={`Чат о мечте «${dreamTitle}»`}>
      <S.ChatHeader>
        <S.ChatAvatar aria-hidden="true">✦</S.ChatAvatar>
        <S.ChatHeaderInfo>
          <strong>Dot — помощник по мечте</strong>
          <span>
            Обсудите мечту «{dreamTitle}»{features.resources && ", найдите ресурсы"} и составьте
            план
          </span>
        </S.ChatHeaderInfo>
        <S.MobileHide aria-hidden="true">● На связи</S.MobileHide>
      </S.ChatHeader>

      <S.ChatBody aria-live="polite">
        {history === undefined && !isError && (
          <S.TypingMessage>Загружаю историю...</S.TypingMessage>
        )}

        {messages.map((message) => (
          <ChatMessageView
            key={message.id}
            message={message}
            isGenerating={isGenerating}
            isConfirming={isConfirming}
            approvePlan={approvePlan}
          />
        ))}
        {isGenerating && <S.TypingMessage>Готовлю ответ...</S.TypingMessage>}
        <div ref={messageEndRef} />
      </S.ChatBody>

      <S.ChatForm onSubmit={(event) => void submitMessage(event)}>
        <S.ChatInput
          name="message"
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
