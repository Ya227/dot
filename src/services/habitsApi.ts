import { createApi } from "@reduxjs/toolkit/query/react";

import { baseQueryWithReauth } from "./baseQueryWithReauth";

export interface Habit {
  id: string;
  user_id: string;
  dream_id: string | null;
  is_ai_generated: boolean;
  title: string;
  description: string | null;
  frequency: "daily";
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateHabitInput {
  title: string;
  dream_id: string | null;
  description?: string | null;
  frequency?: "daily";
}

export interface HabitCompletionSummary {
  habit_id: string;
  completed_on: string[];
  completion_count: number;
}

export interface HabitCompletionsResponse {
  from: string;
  to: string;
  habits: HabitCompletionSummary[];
}

export interface DailyHabitActivity {
  date: string;
  completion_count: number;
  active_habit_count: number;
}

export interface HabitActivityResponse {
  from: string;
  to: string;
  daily_activity: DailyHabitActivity[];
}

export const habitsApi = createApi({
  reducerPath: "habitsApi",
  baseQuery: baseQueryWithReauth,
  refetchOnFocus: true,
  tagTypes: ["Habit", "HabitCompletion", "HabitActivity"],
  keepUnusedDataFor: 60,
  endpoints: (builder) => ({
    getHabits: builder.query<Habit[], void>({
      query: () => "habits",
      providesTags: (habits) =>
        habits
          ? [
              ...habits.map(({ id }) => ({ type: "Habit" as const, id })),
              { type: "Habit" as const, id: "LIST" },
            ]
          : [{ type: "Habit" as const, id: "LIST" }],
    }),
    getHabitCompletions: builder.query<HabitCompletionsResponse, { from: string; to: string }>({
      query: ({ from, to }) => ({
        url: "habits/completions",
        params: { from, to },
      }),
      providesTags: [{ type: "HabitCompletion", id: "LIST" }],
    }),
    getHabitActivity: builder.query<
      HabitActivityResponse,
      { from: string; to: string; timeZone?: string }
    >({
      query: ({ from, to, timeZone }) => ({
        url: "habits/activity",
        params: { from, to, ...(timeZone ? { timeZone } : {}) },
      }),
      providesTags: [{ type: "HabitActivity", id: "LIST" }],
    }),
    createHabit: builder.mutation<Habit, CreateHabitInput>({
      query: (body) => ({
        url: "habits",
        method: "POST",
        body,
      }),
      invalidatesTags: [
        { type: "Habit", id: "LIST" },
        { type: "HabitCompletion", id: "LIST" },
        { type: "HabitActivity", id: "LIST" },
      ],
    }),
    deleteHabit: builder.mutation<void, string>({
      query: (id) => ({
        url: `habits/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: (_result, _error, id) => [
        { type: "Habit", id },
        { type: "Habit", id: "LIST" },
        { type: "HabitCompletion", id: "LIST" },
        { type: "HabitActivity", id: "LIST" },
      ],
    }),
    markHabitCompletion: builder.mutation<
      void,
      { habitId: string; completedOn: string; timeZone?: string }
    >({
      query: ({ habitId, completedOn, timeZone }) => ({
        url: `habits/${habitId}/completions`,
        method: "POST",
        params: timeZone ? { timeZone } : undefined,
        body: { completed_on: completedOn },
      }),
      invalidatesTags: [
        { type: "HabitCompletion", id: "LIST" },
        { type: "HabitActivity", id: "LIST" },
      ],
    }),
    removeHabitCompletion: builder.mutation<void, { habitId: string; completedOn: string }>({
      query: ({ habitId, completedOn }) => ({
        url: `habits/${habitId}/completions/${completedOn}`,
        method: "DELETE",
      }),
      invalidatesTags: [
        { type: "HabitCompletion", id: "LIST" },
        { type: "HabitActivity", id: "LIST" },
      ],
    }),
  }),
});

export const {
  useGetHabitsQuery,
  useGetHabitCompletionsQuery,
  useGetHabitActivityQuery,
  useCreateHabitMutation,
  useDeleteHabitMutation,
  useMarkHabitCompletionMutation,
  useRemoveHabitCompletionMutation,
} = habitsApi;
