import { createApi } from "@reduxjs/toolkit/query/react";

import { baseQueryWithReauth } from "./baseQueryWithReauth";
import { habitsApi } from "./habitsApi";

import type { Dispatch } from "@reduxjs/toolkit";

const refreshHabitsAfterConfirmation = async (
  _arg: unknown,
  { dispatch, queryFulfilled }: { dispatch: Dispatch; queryFulfilled: Promise<unknown> },
) => {
  try {
    await queryFulfilled;
  } catch {
    return;
  }
  dispatch(
    habitsApi.util.invalidateTags([
      { type: "Habit", id: "LIST" },
      { type: "HabitCompletion", id: "LIST" },
      { type: "HabitActivity", id: "LIST" },
    ]),
  );
};

export interface Dream {
  id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  target_date: string | null;
  progress: number;
  dream_status: DreamStatus;
}

export type DreamBoardShape = "rectangle" | "circle" | "triangle" | "star" | "pentagon" | "none";

export interface DreamBoardItem {
  id: string;
  type: "photo" | "sticker" | "link";
  content: string;
  title?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color?: string;
  textColor?: string;
  shape?: DreamBoardShape;
}

export interface DreamBoard {
  items: DreamBoardItem[];
  isSaved: boolean;
}

export type DreamStatus = "not_started" | "active" | "completed";

export interface PlanTask {
  id: string;
  stage_id: string;
  title: string;
  description: string | null;
  is_completed: boolean;
  is_ai_generated: boolean;
  deadline: string | null;
  task_order: number;
  updated_at: string | null;
}

export interface PlanStage {
  id: string;
  dream_id: string;
  title: string;
  stage_order: number;
  status: string;
  progress: number;
  updated_at: string | null;
  tasks: PlanTask[];
}

export interface DreamDetails extends Dream {
  description: string | null;
  dream_status: DreamStatus;
  plan_status: string;
  stages: PlanStage[];
}

export interface CreateDreamInput {
  title: string;
  description: string;
  target_date: string;
  image_url: string | null;
}

export interface UpdateDreamInput {
  id: string;
  title: string;
  description: string;
  target_date: string;
  image_url: string | null;
  dream_status: DreamStatus;
}

export interface PlanDraftTask {
  id?: string;
  title: string;
  deadline: string;
  is_ai_generated: boolean;
  is_completed?: boolean;
}

export interface PlanDraftStage {
  id?: string;
  title: string;
  tasks: PlanDraftTask[];
}

export interface PlanRowVersion {
  id: string;
  updated_at: string | null;
}

export interface AiPlanDraftTask {
  title: string;
  description: string | null;
  deadline: string | null;
}

export interface AiPlanDraftStage {
  title: string;
  tasks: AiPlanDraftTask[];
}

export interface AiPlanProposal {
  proposalId: string;
  expiresAt: string;
  plan: {
    stages: AiPlanDraftStage[];
    habits?: string[];
  };
}

export interface ChatMessage {
  id: string;
  role: "assistant" | "user";
  text: string;
  plan?: AiPlanDraftStage[];
  habits?: string[];
  proposalId?: string;
  expiresAt?: string;
  confirmed?: boolean;
}

export const getApiErrorMessage = (error: unknown, fallback: string): string => {
  if (typeof error !== "object" || error === null) {
    return fallback;
  }

  if ("data" in error && typeof error.data === "object" && error.data !== null) {
    const data = error.data;
    if ("message" in data && typeof data.message === "string") {
      return data.message;
    }
  }
  if ("message" in error && typeof error.message === "string") {
    return error.message;
  }
  return fallback;
};

const isDreamArray = (value: unknown): value is Dream[] =>
  Array.isArray(value) &&
  value.every((dream: unknown) => {
    if (typeof dream !== "object" || dream === null) {
      return false;
    }

    const record = dream as Record<string, unknown>;
    return (
      typeof record.id === "string" &&
      typeof record.title === "string" &&
      (record.description === null || typeof record.description === "string") &&
      typeof record.progress === "number" &&
      (record.image_url === null || typeof record.image_url === "string") &&
      (record.target_date === null || typeof record.target_date === "string") &&
      (record.dream_status === "not_started" ||
        record.dream_status === "active" ||
        record.dream_status === "completed")
    );
  });

export const dreamsApi = createApi({
  reducerPath: "dreamsApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: ["Dream", "Plan", "Chat", "DreamBoard"],
  keepUnusedDataFor: 60,
  endpoints: (builder) => ({
    getDreams: builder.query<Dream[], void>({
      query: () => "dreams",
      transformResponse: (response: unknown) => {
        if (!isDreamArray(response)) {
          throw new Error("Сервер вернул некорректный список мечт");
        }
        return response;
      },
      providesTags: (dreams) =>
        dreams
          ? [
              ...dreams.map(({ id }) => ({ type: "Dream" as const, id })),
              { type: "Dream" as const, id: "LIST" },
            ]
          : [{ type: "Dream" as const, id: "LIST" }],
    }),
    getDream: builder.query<DreamDetails, string>({
      query: (id) => `dreams/${id}`,
      providesTags: (_dream, _error, id) => [
        { type: "Dream", id },
        { type: "Plan", id },
      ],
    }),
    getDreamBoard: builder.query<DreamBoard, string>({
      query: (id) => `dreams/${id}/board`,
      providesTags: (_items, _error, id) => [{ type: "DreamBoard", id }],
    }),
    saveDreamBoard: builder.mutation<DreamBoard, { dreamId: string; items: DreamBoardItem[] }>({
      query: ({ dreamId, items }) => ({
        url: `dreams/${dreamId}/board`,
        method: "PUT",
        body: { items },
      }),
    }),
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
      onQueryStarted: refreshHabitsAfterConfirmation,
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
    createDream: builder.mutation<Dream, CreateDreamInput>({
      query: (body) => ({
        url: "dreams",
        method: "POST",
        body,
      }),
      invalidatesTags: [{ type: "Dream", id: "LIST" }],
    }),
    updateDream: builder.mutation<
      Dream,
      Partial<Omit<UpdateDreamInput, "id">> & { id: string; progress?: number }
    >({
      query: ({ id, ...body }) => ({
        url: `dreams/${id}`,
        method: "PUT",
        body,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: "Dream", id },
        { type: "Dream", id: "LIST" },
        { type: "Plan", id },
      ],
    }),
    deleteDream: builder.mutation<void, string>({
      query: (id) => ({
        url: `dreams/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: (_result, _error, id) => [
        { type: "Dream", id },
        { type: "Dream", id: "LIST" },
        { type: "Plan", id },
      ],
    }),
    generateAiPlan: builder.mutation<AiPlanProposal, string>({
      query: (dreamId) => ({
        url: `dreams/${dreamId}/plan/generate`,
        method: "POST",
      }),
    }),
    reviseAiPlan: builder.mutation<
      AiPlanProposal,
      { dreamId: string; instruction: string; proposalId?: string }
    >({
      query: ({ dreamId, instruction, proposalId }) => ({
        url: `dreams/${dreamId}/plan/revise`,
        method: "POST",
        body: { instruction, ...(proposalId ? { proposalId } : {}) },
      }),
    }),
    confirmAiPlan: builder.mutation<DreamDetails, { dreamId: string; proposalId: string }>({
      onQueryStarted: refreshHabitsAfterConfirmation,
      query: ({ dreamId, proposalId }) => ({
        url: `dreams/${dreamId}/plan/proposals/${proposalId}/confirm`,
        method: "POST",
      }),
      invalidatesTags: (_result, _error, { dreamId }) => [
        { type: "Dream", id: dreamId },
        { type: "Plan", id: dreamId },
      ],
    }),
    saveManualPlan: builder.mutation<
      void,
      { dreamId: string; stages: PlanDraftStage[]; baseline: PlanRowVersion[] }
    >({
      query: ({ dreamId, stages, baseline }) => ({
        url: `dreams/${dreamId}/plan`,
        method: "PUT",
        body: { stages, baseline },
      }),
      invalidatesTags: (_result, error, { dreamId }) =>
        error
          ? []
          : [
              { type: "Dream", id: dreamId },
              { type: "Plan", id: dreamId },
            ],
    }),
    createStage: builder.mutation<
      PlanStage,
      { dreamId: string; title: string; stage_order: number }
    >({
      query: ({ dreamId, title, stage_order }) => ({
        url: `dreams/${dreamId}/stages`,
        method: "POST",
        body: { title, stage_order },
      }),
    }),
    updateStage: builder.mutation<
      PlanStage,
      { id: string; dreamId: string; title: string; status?: string; progress?: number }
    >({
      query: ({ id, title, status, progress }) => ({
        url: `stages/${id}`,
        method: "PUT",
        body: { title, status, progress },
      }),
    }),
    deleteStage: builder.mutation<void, { id: string; dreamId: string }>({
      query: ({ id }) => ({
        url: `stages/${id}`,
        method: "DELETE",
      }),
    }),
    createTask: builder.mutation<
      PlanTask,
      {
        stageId: string;
        dreamId: string;
        title: string;
        deadline: string;
        task_order: number;
        is_ai_generated: boolean;
      }
    >({
      query: ({ stageId, title, deadline, task_order, is_ai_generated }) => ({
        url: `stages/${stageId}/tasks`,
        method: "POST",
        body: { title, deadline: deadline || null, task_order, is_ai_generated },
      }),
    }),
    updateTask: builder.mutation<
      PlanTask,
      {
        id: string;
        dreamId: string;
        title?: string;
        deadline?: string | null;
        is_completed?: boolean;
      }
    >({
      query: ({ id, title, deadline, is_completed }) => ({
        url: `tasks/${id}`,
        method: "PATCH",
        body: { title, deadline, is_completed },
      }),
      invalidatesTags: (_result, error, { dreamId }) =>
        error ? [] : [{ type: "Plan", id: dreamId }],
      onQueryStarted: async ({ id, dreamId, is_completed }, { dispatch, queryFulfilled }) => {
        try {
          await queryFulfilled;
        } catch {
          return;
        }
        if (is_completed === undefined) return;

        let updatedDreamProgress: number | undefined;
        dispatch(
          dreamsApi.util.updateQueryData("getDream", dreamId, (dream) => {
            const stage = dream.stages.find((item) => item.tasks.some((task) => task.id === id));
            const task = stage?.tasks.find((item) => item.id === id);
            if (!stage || !task) return;

            task.is_completed = is_completed;
            const completedInStage = stage.tasks.filter((item) => item.is_completed).length;
            stage.progress = stage.tasks.length
              ? Math.round((completedInStage / stage.tasks.length) * 100)
              : 0;
            stage.status =
              completedInStage === 0
                ? "pending"
                : completedInStage === stage.tasks.length
                  ? "completed"
                  : "in_progress";

            const allTasks = dream.stages.flatMap((item) => item.tasks);
            const completedTasks = allTasks.filter((item) => item.is_completed).length;
            updatedDreamProgress = allTasks.length
              ? Math.round((completedTasks / allTasks.length) * 100)
              : 0;
            dream.progress = updatedDreamProgress;
          }),
        );

        if (updatedDreamProgress !== undefined) {
          const progress = updatedDreamProgress;
          dispatch(
            dreamsApi.util.updateQueryData("getDreams", undefined, (dreams) => {
              const dream = dreams.find((item) => item.id === dreamId);
              if (dream) dream.progress = progress;
            }),
          );
        }
      },
    }),
    deleteTask: builder.mutation<void, { id: string; dreamId: string }>({
      query: ({ id }) => ({
        url: `tasks/${id}`,
        method: "DELETE",
      }),
    }),
  }),
});

export const {
  useGetDreamsQuery,
  useGetDreamQuery,
  useGetDreamBoardQuery,
  useSaveDreamBoardMutation,
  useGetDreamChatQuery,
  useImportChatHistoryMutation,
  useSendChatMessageMutation,
  useConfirmChatPlanMutation,
  useCreateDreamMutation,
  useUpdateDreamMutation,
  useDeleteDreamMutation,
  useGenerateAiPlanMutation,
  useReviseAiPlanMutation,
  useConfirmAiPlanMutation,
  useSaveManualPlanMutation,
  useCreateStageMutation,
  useUpdateStageMutation,
  useDeleteStageMutation,
  useCreateTaskMutation,
  useUpdateTaskMutation,
  useDeleteTaskMutation,
} = dreamsApi;
