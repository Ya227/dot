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
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(habitsApi.middleware),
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

    return { data: null };
  });
};

describe("Запросы к серверу для работы с привычками", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setSuccessfulResponses();
  });

  it("запрашивает список привычек", async () => {
    const store = createStore();

    const result = await store.dispatch(habitsApi.endpoints.getHabits.initiate()).unwrap();

    expect(result[0].title).toBe("Читать");
    expect(mockedBaseQuery.mock.calls[0][0]).toBe("habits");
  });

  it("запрашивает отметки за выбранный период", async () => {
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

  it("запрашивает статистику за выбранный период с учётом часового пояса", async () => {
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

  it("запрашивает статистику без часового пояса, если он неизвестен", async () => {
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

  it("отправляет название привычки и идентификатор связанной мечты при создании", async () => {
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

  it("отправляет запрос на удаление выбранной привычки", async () => {
    const store = createStore();

    await store.dispatch(habitsApi.endpoints.deleteHabit.initiate("habit-1")).unwrap();

    expect(mockedBaseQuery.mock.calls[0][0]).toEqual({
      url: "habits/habit-1",
      method: "DELETE",
    });
  });

  it("передаёт дату и часовой пояс при добавлении отметки", async () => {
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

  it("снимает отметку с выбранной привычки за указанную дату", async () => {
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
});
