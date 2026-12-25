import "@testing-library/jest-dom/jest-globals";

import React from "react";

import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";

import Habits from "../../src/pages/habits";
import { useGetDreamsQuery } from "../../src/services/dreamsApi";
import {
  useCreateHabitMutation,
  useDeleteHabitMutation,
  useGetHabitActivityQuery,
  useGetHabitCompletionsQuery,
  useGetHabitsQuery,
  useMarkHabitCompletionMutation,
  useRemoveHabitCompletionMutation,
} from "../../src/services/habitsApi";

jest.mock("../../src/services/dreamsApi", () => ({
  getApiErrorMessage: jest.requireActual<typeof import("../../src/services/apiError")>(
    "../../src/services/apiError",
  ).getApiErrorMessage,
  useGetDreamsQuery: jest.fn(),
}));

jest.mock("../../src/services/habitsApi", () => ({
  useCreateHabitMutation: jest.fn(),
  useDeleteHabitMutation: jest.fn(),
  useGetHabitActivityQuery: jest.fn(),
  useGetHabitCompletionsQuery: jest.fn(),
  useGetHabitsQuery: jest.fn(),
  useMarkHabitCompletionMutation: jest.fn(),
  useRemoveHabitCompletionMutation: jest.fn(),
}));

const mockedUseGetDreamsQuery = jest.mocked(useGetDreamsQuery);
const mockedUseGetHabitsQuery = jest.mocked(useGetHabitsQuery);
const mockedUseGetHabitCompletionsQuery = jest.mocked(useGetHabitCompletionsQuery);
const mockedUseGetHabitActivityQuery = jest.mocked(useGetHabitActivityQuery);
const mockedUseCreateHabitMutation = jest.mocked(useCreateHabitMutation);
const mockedUseDeleteHabitMutation = jest.mocked(useDeleteHabitMutation);
const mockedUseMarkHabitCompletionMutation = jest.mocked(useMarkHabitCompletionMutation);
const mockedUseRemoveHabitCompletionMutation = jest.mocked(useRemoveHabitCompletionMutation);

const dreams = [
  {
    id: "dream-1",
    title: "Открыть кофейню",
    description: null,
    image_url: "https://example.com/coffee.jpg",
    target_date: null,
    progress: 20,
    dream_status: "active",
  },
];

const serverHabits = [
  {
    id: "habit-1",
    user_id: "user-1",
    dream_id: "dream-1",
    title: "Читать",
    description: null,
    frequency: "daily" as const,
    is_active: true,
    created_at: "2026-12-20",
    updated_at: "2026-12-20",
  },
  {
    id: "habit-2",
    user_id: "user-1",
    dream_id: null,
    title: "Бегать",
    description: null,
    frequency: "daily" as const,
    is_active: true,
    created_at: "2026-12-20",
    updated_at: "2026-12-20",
  },
];

const mockCreateUnwrap = jest.fn<() => Promise<unknown>>();
const mockDeleteUnwrap = jest.fn<() => Promise<void>>();
const mockMarkUnwrap = jest.fn<() => Promise<void>>();
const mockRemoveUnwrap = jest.fn<() => Promise<void>>();
const mockCreateHabit = jest.fn((_input: unknown) => ({ unwrap: mockCreateUnwrap }));
const mockDeleteHabit = jest.fn((_id: string) => ({ unwrap: mockDeleteUnwrap }));
const mockMarkCompletion = jest.fn((_input: unknown) => ({ unwrap: mockMarkUnwrap }));
const mockRemoveCompletion = jest.fn((_input: unknown) => ({ unwrap: mockRemoveUnwrap }));

const setPageState = ({
  isHabitsLoading = false,
  weekCompletions,
  monthCompletions,
  activity,
}: {
  isHabitsLoading?: boolean;
  weekCompletions?: unknown;
  monthCompletions?: unknown;
  activity?: unknown;
} = {}) => {
  mockedUseGetDreamsQuery.mockReturnValue({
    data: dreams,
  } as unknown as ReturnType<typeof useGetDreamsQuery>);
  mockedUseGetHabitsQuery.mockReturnValue({
    data: serverHabits,
    isLoading: isHabitsLoading,
  } as unknown as ReturnType<typeof useGetHabitsQuery>);
  mockedUseGetHabitCompletionsQuery.mockImplementation((range: unknown) => {
    const { from } = range as { from: string };
    const result =
      from === "2026-12-21"
        ? (weekCompletions ?? {
            from: "2026-12-21",
            to: "2026-12-27",
            habits: [],
          })
        : (monthCompletions ?? {
            from: "2026-12-01",
            to: "2026-12-31",
            habits: [],
          });
    return { data: result } as never;
  });
  mockedUseGetHabitActivityQuery.mockReturnValue({
    data: activity,
    isSuccess: true,
  } as unknown as ReturnType<typeof useGetHabitActivityQuery>);
  mockedUseCreateHabitMutation.mockReturnValue([
    mockCreateHabit,
    { isLoading: false },
  ] as unknown as ReturnType<typeof useCreateHabitMutation>);
  mockedUseDeleteHabitMutation.mockReturnValue([mockDeleteHabit] as unknown as ReturnType<
    typeof useDeleteHabitMutation
  >);
  mockedUseMarkHabitCompletionMutation.mockReturnValue([
    mockMarkCompletion,
  ] as unknown as ReturnType<typeof useMarkHabitCompletionMutation>);
  mockedUseRemoveHabitCompletionMutation.mockReturnValue([
    mockRemoveCompletion,
  ] as unknown as ReturnType<typeof useRemoveHabitCompletionMutation>);
};

describe("Страница привычек", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-12-22T12:00:00"));
    mockCreateUnwrap.mockResolvedValue({});
    mockDeleteUnwrap.mockResolvedValue(undefined);
    mockMarkUnwrap.mockResolvedValue(undefined);
    mockRemoveUnwrap.mockResolvedValue(undefined);
    setPageState();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("показывает состояние загрузки привычек", () => {
    setPageState({ isHabitsLoading: true });
    render(<Habits />);

    expect(screen.getByText("Загрузка привычек...")).toBeInTheDocument();
  });

  it("показывает связанную мечту и отметки привычки за неделю", () => {
    setPageState({
      weekCompletions: {
        habits: [
          {
            habit_id: "habit-1",
            completed_on: ["2026-12-21", "2026-12-23"],
            completion_count: 2,
          },
        ],
      },
    });
    render(<Habits />);

    expect(screen.getByText("Выполнено 2 раза")).toBeInTheDocument();
    expect(screen.getByText(dreams[0].title)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Читать, Пн: выполнено" })).toBePressed();
    expect(screen.getByRole("button", { name: "Читать, Вт: не выполнено" })).not.toBePressed();
    expect(screen.getByRole("button", { name: "Читать, Ср: выполнено" })).toBePressed();
  });

  it("показывает названия выполненных привычек в статистике за месяц", () => {
    setPageState({
      monthCompletions: {
        habits: [
          {
            habit_id: "habit-1",
            completed_on: ["2026-12-22"],
            completion_count: 1,
          },
        ],
      },
      activity: {
        from: "2026-12-01",
        to: "2026-12-31",
        daily_activity: [
          {
            date: "2026-12-22",
            completion_count: 1,
            active_habit_count: 2,
          },
        ],
      },
    });
    render(<Habits />);

    fireEvent.click(screen.getByRole("button", { name: /^Привычки/ }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Читать");
    expect(screen.getByRole("dialog")).not.toHaveTextContent("Бегать");
  });

  it("создаёт привычку для выбранной мечты и закрывает форму", async () => {
    render(<Habits />);

    fireEvent.click(screen.getByRole("button", { name: "+ Новая привычка" }));
    fireEvent.change(screen.getByLabelText("Название привычки"), {
      target: { value: "Учить слова" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Связанная мечта" }));
    fireEvent.click(screen.getByRole("option", { name: dreams[0].title }));
    fireEvent.click(screen.getByRole("button", { name: "Создать привычку" }));

    await waitFor(() => {
      expect(mockCreateHabit).toHaveBeenCalledWith({
        title: "Учить слова",
        dream_id: "dream-1",
      });
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("показывает ошибку создания и оставляет форму открытой", async () => {
    mockCreateUnwrap.mockRejectedValue({
      data: { message: "Не удалось создать привычку" },
    });
    render(<Habits />);

    fireEvent.click(screen.getByRole("button", { name: "+ Новая привычка" }));
    const title = screen.getByLabelText("Название привычки");
    fireEvent.change(title, { target: { value: "Читать" } });
    fireEvent.click(screen.getByRole("button", { name: "Создать привычку" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Не удалось создать привычку");
    expect(title).toBeInTheDocument();
    expect(title).toHaveValue("Читать");
  });

  it("отмечает выполнение привычки в часовом поясе пользователя", async () => {
    render(<Habits />);

    fireEvent.click(screen.getByRole("button", { name: "Читать, Ср: не выполнено" }));

    expect(screen.getByRole("button", { name: "Читать, Ср: не выполнено" })).toBeDisabled();
    expect(mockMarkCompletion).toHaveBeenCalledWith({
      habitId: "habit-1",
      completedOn: "2026-12-23",
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Читать, Ср: не выполнено" })).toBeEnabled();
    });
  });

  it("снимает отметку за выбранный день", async () => {
    setPageState({
      weekCompletions: {
        habits: [
          {
            habit_id: "habit-1",
            completed_on: ["2026-12-23"],
            completion_count: 1,
          },
        ],
      },
    });
    render(<Habits />);

    fireEvent.click(screen.getByRole("button", { name: "Читать, Ср: выполнено" }));

    expect(screen.getByRole("button", { name: "Читать, Ср: выполнено" })).toBeDisabled();
    expect(mockRemoveCompletion).toHaveBeenCalledWith({
      habitId: "habit-1",
      completedOn: "2026-12-23",
    });
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Читать, Ср: выполнено" })).toBeEnabled();
    });
  });

  it("сообщает об ошибке, если отметку не удалось сохранить", async () => {
    mockMarkUnwrap.mockRejectedValue({});
    render(<Habits />);

    fireEvent.click(screen.getByRole("button", { name: "Читать, Ср: не выполнено" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Не удалось обновить отметку привычки",
    );
  });

  it("отменяет удаление привычки по кнопке «Нет»", () => {
    render(<Habits />);

    fireEvent.click(screen.getByRole("button", { name: "Удалить привычку «Читать»" }));
    expect(screen.getByRole("alertdialog")).toHaveTextContent("Читать");
    fireEvent.click(screen.getByRole("button", { name: "Нет" }));

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(mockDeleteHabit).not.toHaveBeenCalled();
  });

  it("показывает процесс удаления и закрывает диалог после ответа сервера", async () => {
    let resolveDelete: (() => void) | undefined;
    mockDeleteUnwrap.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveDelete = resolve;
        }),
    );
    render(<Habits />);

    fireEvent.click(screen.getByRole("button", { name: "Удалить привычку «Читать»" }));
    fireEvent.click(screen.getByRole("button", { name: "Да" }));

    expect(mockDeleteHabit).toHaveBeenCalledWith("habit-1");
    const dialog = within(screen.getByRole("alertdialog"));
    expect(dialog.getByRole("button", { name: "Удаление..." })).toBeDisabled();
    expect(dialog.getByRole("button", { name: "Нет" })).toBeDisabled();
    resolveDelete?.();

    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });
  });

  it("показывает ошибку сервера и оставляет окно удаления открытым", async () => {
    mockDeleteUnwrap.mockRejectedValue({
      data: { message: "Удаление временно недоступно" },
    });
    render(<Habits />);

    fireEvent.click(screen.getByRole("button", { name: "Удалить привычку «Читать»" }));
    fireEvent.click(screen.getByRole("button", { name: "Да" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Удаление временно недоступно");
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
  });
});
