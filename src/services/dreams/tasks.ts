import { invalidatePlan } from "./cache";
import { dreamCore } from "./core";

import type { DreamBuilder } from "./core";
import type { PlanTask, PlanStage } from "./types";

export const tasksEndpoints = (builder: DreamBuilder) => ({
  createStage: builder.mutation<PlanStage, { dreamId: string; title: string; stage_order: number }>(
    {
      invalidatesTags: invalidatePlan,
      query: ({ dreamId, title, stage_order }) => ({
        url: `dreams/${dreamId}/stages`,
        method: "POST",
        body: { title, stage_order },
      }),
    },
  ),
  updateStage: builder.mutation<PlanStage, { id: string; dreamId: string; title: string }>({
    invalidatesTags: invalidatePlan,
    query: ({ id, title }) => ({
      url: `stages/${id}`,
      method: "PUT",
      body: { title },
    }),
  }),
  deleteStage: builder.mutation<void, { id: string; dreamId: string }>({
    invalidatesTags: invalidatePlan,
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
    invalidatesTags: invalidatePlan,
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
        dreamCore.util.updateQueryData("getDream", dreamId, (dream) => {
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
          dreamCore.util.updateQueryData("getDreams", undefined, (dreams) => {
            const dream = dreams.find((item) => item.id === dreamId);
            if (dream) dream.progress = progress;
          }),
        );
      }
    },
  }),
  deleteTask: builder.mutation<void, { id: string; dreamId: string }>({
    invalidatesTags: invalidatePlan,
    query: ({ id }) => ({
      url: `tasks/${id}`,
      method: "DELETE",
    }),
  }),
});
