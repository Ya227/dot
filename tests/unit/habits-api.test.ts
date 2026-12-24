/** @jest-environment node */

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { configureStore } from "@reduxjs/toolkit";

import { baseQueryWithReauth } from "../../src/services/baseQueryWithReauth";
import { habitsApi } from "../../src/services/habitsApi";

jest.mock("../../src/services/baseQueryWithReauth", () => ({
  baseQueryWithReauth: jest.fn(),
}));

const mockedBaseQuery = jest.mocked(baseQueryWithReauth);

const createStore = () =>
  configureStore({
    reducer: {
      [habitsApi.reducerPath]: habitsApi.reducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(habitsApi.middleware),
  });

const setSuccessfulResponses = () => {
  mockedBaseQuery.mockImplementation(async (args) => {
    if (typeof args === "string" && args === "habits") {
      return {
        data: [
          {
            id: "habit-1",
            user_id: "user-1",
            dream_id: null,
            title: "Читать",
            description: null,
            frequency: "daily",
            is_active: true,
            created_at: "2026-12-22",
            updated_at: "2026-12-22",
          },
        ],
      };
    }

    if (
      typeof args === "object" &&
      args !== null &&
      "url" in args &&
      args.url === "habits/completions"
    ) {
      return {
        data: {
          from: "2026-12-21",
          to: "2026-12-27",
          habits: [],
        },
      };
    }

    if (
      typeof args === "object" &&
      args !== null &&
      "url" in args &&
      args.url === "habits/activity"
    ) {
      return {
        data: {
          from: "2026-12-22",
          to: "2026-12-22",
          daily_activity: [],
        },
      };
    }

    if (
      typeof args === "object" &&
      args !== null &&
      "url" in args &&
      typeof args.url === "string"
    ) {
      if (args.url === "habits" && "method" in args && args.method === "POST") {
        return {
          data: {
            id: "habit-1",
            user_id: "user-1",
            dream_id: "dream-1",
            title: "Читать",
            description: null,
            frequency: "daily",
            is_active: true,
            created_at: "2026-12-22",
            updated_at: "2026-12-22",
          },
        };
      }
      return { data: null };
    }

    return { data: undefined };
  });
};

describe("habitsApi", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setSuccessfulResponses();
  });

  it("запрашивает список привычек через getHabits", async () => {
    const store = createStore();

    const result = await store.dispatch(habitsApi.endpoints.getHabits.initiate()).unwrap();

    expect(result[0].title).toBe("Читать");
    expect(mockedBaseQuery.mock.calls[0][0]).toBe("habits");
  });

  it("запрашивает completions с диапазоном дат", async () => {
    const store = createStore();

    await store
      .dispatch(
        habitsApi.endpoints.getHabitCompletions.initiate({
          from: "2026-12-21",
          to: "2026-12-27",
        }),
      )
      .unwrap();

    expect(mockedBaseQuery.mock.calls[0][0]).toEqual({
      url: "habits/completions",
      params: {
        from: "2026-12-21",
        to: "2026-12-27",
      },
    });
  });

  it("запрашивает activity с диапазоном дат и timezone", async () => {
    const store = createStore();

    await store
      .dispatch(
        habitsApi.endpoints.getHabitActivity.initiate({
          from: "2026-12-01",
          to: "2026-12-31",
          timeZone: "Europe/Moscow",
        }),
      )
      .unwrap();

    expect(mockedBaseQuery.mock.calls[0][0]).toEqual({
      url: "habits/activity",
      params: {
        from: "2026-12-01",
        to: "2026-12-31",
        timeZone: "Europe/Moscow",
      },
    });
  });

  it("не передает timezone в activity при его отсутствии", async () => {
    const store = createStore();

    await store
      .dispatch(
        habitsApi.endpoints.getHabitActivity.initiate({
          from: "2026-12-01",
          to: "2026-12-31",
        }),
      )
      .unwrap();

    expect(mockedBaseQuery.mock.calls[0][0]).toEqual({
      url: "habits/activity",
      params: {
        from: "2026-12-01",
        to: "2026-12-31",
      },
    });
  });

  it("создает привычку с POST-запросом и body", async () => {
    const store = createStore();

    await store
      .dispatch(
        habitsApi.endpoints.createHabit.initiate({
          title: "Читать",
          dream_id: "dream-1",
        }),
      )
      .unwrap();

    expect(mockedBaseQuery.mock.calls[0][0]).toEqual({
      url: "habits",
      method: "POST",
      body: {
        title: "Читать",
        dream_id: "dream-1",
      },
    });
  });

  it("удаляет привычку через DELETE-запрос", async () => {
    const store = createStore();

    await store
      .dispatch(habitsApi.endpoints.deleteHabit.initiate("habit-1"))
      .unwrap();

    expect(mockedBaseQuery.mock.calls[0][0]).toEqual({
      url: "habits/habit-1",
      method: "DELETE",
    });
  });

  it("добавляет отметку с POST-запросом, датой и timezone", async () => {
    const store = createStore();

    await store
      .dispatch(
        habitsApi.endpoints.markHabitCompletion.initiate({
          habitId: "habit-1",
          completedOn: "2026-12-22",
          timeZone: "Europe/Moscow",
        }),
      )
      .unwrap();

    expect(mockedBaseQuery.mock.calls[0][0]).toEqual({
      url: "habits/habit-1/completions",
      method: "POST",
      params: { timeZone: "Europe/Moscow" },
      body: { completed_on: "2026-12-22" },
    });
  });

  it("добавляет отметку без timezone", async () => {
    const store = createStore();

    await store
      .dispatch(
        habitsApi.endpoints.markHabitCompletion.initiate({
          habitId: "habit-1",
          completedOn: "2026-12-22",
        }),
      )
      .unwrap();

    expect(mockedBaseQuery.mock.calls[0][0]).toEqual({
      url: "habits/habit-1/completions",
      method: "POST",
      params: undefined,
      body: { completed_on: "2026-12-22" },
    });
  });

  it("удаляет отметку через DELETE-запрос", async () => {
    const store = createStore();

    await store
      .dispatch(
        habitsApi.endpoints.removeHabitCompletion.initiate({
          habitId: "habit-1",
          completedOn: "2026-12-22",
        }),
      )
      .unwrap();

    expect(mockedBaseQuery.mock.calls[0][0]).toEqual({
      url: "habits/habit-1/completions/2026-12-22",
      method: "DELETE",
    });
  });

  it("экспортирует все hook-функции endpoints", () => {
    expect(habitsApi.endpoints.getHabits).toBeDefined();
    expect(habitsApi.endpoints.getHabitCompletions).toBeDefined();
    expect(habitsApi.endpoints.getHabitActivity).toBeDefined();
    expect(habitsApi.endpoints.createHabit).toBeDefined();
    expect(habitsApi.endpoints.deleteHabit).toBeDefined();
    expect(habitsApi.endpoints.markHabitCompletion).toBeDefined();
    expect(habitsApi.endpoints.removeHabitCompletion).toBeDefined();
  });
});
