import { refreshHabitsAfterChange } from "./cache";

import type { DreamBuilder } from "./core";
import type { ChatMessage } from "./types";

export const chatEndpoints = (builder: DreamBuilder) => ({
  getDreamChat: builder.query<ChatMessage[], string>({
    query: (dreamId) => `dreams/${dreamId}/chat`,
    providesTags: (_result, _error, id) => [{ type: "Chat", id }],
  }),
  importChatHistory: builder.mutation<ChatMessage[], { dreamId: string; messages: unknown[] }>({
    query: ({ dreamId, messages }) => ({
      url: `dreams/${dreamId}/chat/import`,
      method: "POST",
      body: { messages },
    }),
    invalidatesTags: (_result, _error, { dreamId }) => [{ type: "Chat", id: dreamId }],
  }),
  sendChatMessage: builder.mutation<ChatMessage[], { dreamId: string; instruction: string }>({
    query: ({ dreamId, instruction }) => ({
      url: `dreams/${dreamId}/chat/messages`,
      method: "POST",
      body: { instruction },
    }),
    invalidatesTags: (_result, _error, { dreamId }) => [{ type: "Chat", id: dreamId }],
  }),
  confirmChatPlan: builder.mutation<
    ChatMessage[],
    { dreamId: string; proposalId: string; messageId: string }
  >({
    onQueryStarted: refreshHabitsAfterChange,
    query: ({ dreamId, proposalId, messageId }) => ({
      url: `dreams/${dreamId}/chat/proposals/${proposalId}/confirm`,
      method: "POST",
      body: { messageId },
    }),
    invalidatesTags: (_result, _error, { dreamId }) => [
      { type: "Chat", id: dreamId },
      { type: "Dream", id: dreamId },
      { type: "Plan", id: dreamId },
    ],
  }),
});
