import { createApi } from "@reduxjs/toolkit/query/react";

import { refreshHabitsAfterChange } from "./cache";
import { baseQueryWithReauth } from "../baseQueryWithReauth";

import type { DreamBoard, Dream, DreamDetails, CreateDreamInput, UpdateDreamInput } from "./types";
import type { EndpointBuilder } from "@reduxjs/toolkit/query";
const tags = ["Dream", "Plan", "Chat", "DreamBoard"] as const;
export type DreamBuilder = EndpointBuilder<
  typeof baseQueryWithReauth,
  (typeof tags)[number],
  "dreamsApi"
>;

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

export const dreamCore = createApi({
  reducerPath: "dreamsApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: tags,
  keepUnusedDataFor: 60,
  endpoints: (builder) => ({
    getDreamBoard: builder.query<DreamBoard, string>({
      query: (id) => `dreams/${id}/board`,
      providesTags: (_items, _error, id) => [{ type: "DreamBoard", id }],
    }),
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
      onQueryStarted: refreshHabitsAfterChange,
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
  }),
});
