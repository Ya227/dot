import "@testing-library/jest-dom/jest-globals";

import React from "react";

import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import WelcomeHabits from "../../src/components/welcomeHabits/welcomeHabits";
import CreateHabitForm from "../../src/features/createHabitForm/createHabitForm";
import {
  HabitsActivityDashboard,
} from "../../src/features/habitsActivityDashboard/habitsActivityDashboard";
import HabitsList, {
  HabitDeleteDialog,
} from "../../src/features/habitsList/habitsList";
import Habits from "../../src/pages/habits";
import {
  useGetDreamsQuery,
} from "../../src/services/dreamsApi";
import {
  useCreateHabitMutation,
  useDeleteHabitMutation,
  useGetHabitActivityQuery,
  useGetHabitCompletionsQuery,
  useGetHabitsQuery,
  useMarkHabitCompletionMutation,
  useRemoveHabitCompletionMutation,
} from "../../src/services/habitsApi";

jest.mock("../../src/components/welcomeHabits/welcomeHabits", () => ({
  __esModule: true,
  default: jest.fn(),
}));

jest.mock("../../src/features/createHabitForm/createHabitForm", () => ({
  __esModule: true,
  default: jest.fn(),
}));

jest.mock("../../src/features/habitsActivityDashboard/habitsActivityDashboard", () => ({
  HabitsActivityDashboard: jest.fn(),
}));

jest.mock("../../src/features/habitsList/habitsList", () => ({
  __esModule: true,
  default: jest.fn(),
  HabitDeleteDialog: jest.fn(),
}));

jest.mock("../../src/services/dreamsApi", () => ({
  getApiErrorMessage: (error: unknown, fallback: string) => {
    if (
      typeof error === "object" &&
      error !== null &&
      "data" in error &&
      typeof error.data === "object" &&
      error.data !== null &&
      "message" in error.data &&
      typeof error.data.message === "string"
    ) {
      return error.data.message;
    }
    return fallback;
  },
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
const mockedWelcomeHabits = jest.mocked(WelcomeHabits);
const mockedCreateHabitForm = jest.mocked(CreateHabitForm);
const mockedHabitsList = jest.mocked(HabitsList);
const mockedHabitDeleteDialog = jest.mocked(HabitDeleteDialog);
const mockedHabitsActivityDashboard = jest.mocked(HabitsActivityDashboard);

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
  isActivityLoaded = true,
  isCreateLoading = false,
}: {
  isHabitsLoading?: boolean;
  weekCompletions?: unknown;
  monthCompletions?: unknown;
  activity?: unknown;
  isActivityLoaded?: boolean;
  isCreateLoading?: boolean;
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
    const result = from === "2026-12-21"
      ? weekCompletions ?? {
          from: "2026-12-21",
          to: "2026-12-27",
          habits: [],
        }
      : monthCompletions ?? {
          from: "2026-12-01",
          to: "2026-12-31",
          habits: [],
        };
    return { data: result } as never;
  });
  mockedUseGetHabitActivityQuery.mockReturnValue({
    data: activity,
    isSuccess: isActivityLoaded,
  } as unknown as ReturnType<typeof useGetHabitActivityQuery>);
  mockedUseCreateHabitMutation.mockReturnValue([
    mockCreateHabit,
    { isLoading: isCreateLoading },
  ] as unknown as ReturnType<typeof useCreateHabitMutation>);
  mockedUseDeleteHabitMutation.mockReturnValue([
    mockDeleteHabit,
  ] as unknown as ReturnType<typeof useDeleteHabitMutation>);
  mockedUseMarkHabitCompletionMutation.mockReturnValue([
    mockMarkCompletion,
  ] as unknown as ReturnType<typeof useMarkHabitCompletionMutation>);
  mockedUseRemoveHabitCompletionMutation.mockReturnValue([
    mockRemoveCompletion,
  ] as unknown as ReturnType<typeof useRemoveHabitCompletionMutation>);
};

describe("Habits page", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-12-22T12:00:00"));
    mockCreateUnwrap.mockResolvedValue({});
    mockDeleteUnwrap.mockResolvedValue(undefined);
    mockMarkUnwrap.mockResolvedValue(undefined);
    mockRemoveUnwrap.mockResolvedValue(undefined);
    setPageState();

    mockedWelcomeHabits.mockImplementation(({ onNewHabitClick }) => (
      <button type="button" onClick={onNewHabitClick}>
        Новая привычка
      </button>
    ));

    mockedCreateHabitForm.mockImplementation(
      ({ dreams: formDreams, onSubmit, onCancel, isSaving }) => (
        <div data-testid="create-habit-form">
          <span data-testid="form-dream-count">{formDreams?.length}</span>
          <span data-testid="form-saving">{String(isSaving)}</span>
          <button
            type="button"
            onClick={() => onSubmit({ title: "Учить слова", dreamId: "dream-1" })}
          >
            Сохранить привычку
          </button>
          <button type="button" onClick={onCancel}>
            Отменить привычку
          </button>
        </div>
      ),
    );

    mockedHabitsList.mockImplementation(
      ({ habits = [], onToggleDay, onDeleteHabit, deletingHabitId, pendingDayKey }) => (
        <section>
          {habits.map((habit) => (
            <article key={habit.id} data-testid={`habit-${habit.id}`}>
              <span>{habit.title}</span>
              <span data-testid={`${habit.id}-count`}>{habit.completedCount}</span>
              <span data-testid={`${habit.id}-dream`}>{habit.dreamTitle}</span>
              <span data-testid={`${habit.id}-days`}>{habit.weekDays.join(",")}</span>
              <span data-testid={`${habit.id}-deleting`}>{String(deletingHabitId === habit.id)}</span>
              <span data-testid={`${habit.id}-pending`}>{pendingDayKey}</span>
              <button
                type="button"
                onClick={() => onToggleDay?.(habit.id, 2, !habit.weekDays[2])}
              >
                Переключить {habit.id}
              </button>
              <button type="button" onClick={() => onDeleteHabit?.(habit)}>
                Удалить {habit.id}
              </button>
            </article>
          ))}
        </section>
      ),
    );

    mockedHabitDeleteDialog.mockImplementation(
      ({ habit, isDeleting, onConfirm, onCancel }) =>
        habit ? (
          <div role="alertdialog" data-testid="delete-dialog">
            <span>{habit.title}</span>
            <span data-testid="delete-is-loading">{String(isDeleting)}</span>
            <button type="button" onClick={onConfirm}>Да</button>
            <button type="button" onClick={onCancel}>Нет</button>
          </div>
        ) : null,
    );

    mockedHabitsActivityDashboard.mockImplementation(
      ({ monthLabel, dailyActivity = [] }) => (
        <section data-testid="activity-dashboard">
          <span>{monthLabel}</span>
          {dailyActivity.map((item) => (
            <span key={item.day} data-testid={`day-${item.day}`}>
              {item.completedHabitTitles?.join(",")}
            </span>
          ))}
        </section>
      ),
    );
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("показывает состояние загрузки привычек", () => {
    setPageState({ isHabitsLoading: true });
    render(<Habits />);

    expect(screen.getByText("Загрузка привычек...")).toBeInTheDocument();
  });

  it("запрашивает недельный и месячный диапазоны и передает данные в API-хуки", () => {
    setPageState({
      weekCompletions: {
        from: "2026-12-21",
        to: "2026-12-27",
        habits: [
          {
            habit_id: "habit-1",
            completed_on: ["2026-12-21", "2026-12-23"],
            completion_count: 2,
          },
        ],
      },
      monthCompletions: {
        from: "2026-12-01",
        to: "2026-12-31",
        habits: [],
      },
    });
    render(<Habits />);

    expect(mockedUseGetHabitCompletionsQuery).toHaveBeenCalledWith({
      from: "2026-12-21",
      to: "2026-12-27",
    });
    expect(mockedUseGetHabitCompletionsQuery).toHaveBeenCalledWith({
      from: "2026-12-01",
      to: "2026-12-31",
    });
    expect(mockedUseGetHabitActivityQuery).toHaveBeenCalledWith({
      from: "2026-12-01",
      to: "2026-12-31",
    });
  });

  it("сопоставляет привычки с мечтами и completion-данными", () => {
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

    expect(screen.getByTestId("habit-1-count")).toHaveTextContent("2");
    expect(screen.getByTestId("habit-1-dream")).toHaveTextContent("Открыть кофейню");
    expect(screen.getByTestId("habit-1-days")).toHaveTextContent("true,false,true,false,false,false,false");
    expect(screen.getByTestId("habit-2-count")).toHaveTextContent("0");
  });

  it("формирует месячную activity с названиями выполненных привычек", () => {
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

    expect(screen.getByTestId("activity-dashboard")).toBeInTheDocument();
    expect(screen.getByTestId("day-22")).toHaveTextContent("Читать");
  });

  it("не показывает dashboard до успешной загрузки activity", () => {
    setPageState({ isActivityLoaded: false });
    render(<Habits />);

    expect(screen.queryByTestId("activity-dashboard")).not.toBeInTheDocument();
  });

  it("открывает форму создания и передает мечты", () => {
    render(<Habits />);

    fireEvent.click(screen.getByRole("button", { name: "Новая привычка" }));

    expect(screen.getByTestId("create-habit-form")).toBeInTheDocument();
    expect(screen.getByTestId("form-dream-count")).toHaveTextContent("1");
  });

  it("создает привычку с dream_id и закрывает форму", async () => {
    render(<Habits />);

    fireEvent.click(screen.getByRole("button", { name: "Новая привычка" }));
    fireEvent.click(screen.getByRole("button", { name: "Сохранить привычку" }));

    await waitFor(() => {
      expect(mockCreateHabit).toHaveBeenCalledWith({
        title: "Учить слова",
        dream_id: "dream-1",
      });
      expect(screen.queryByTestId("create-habit-form")).not.toBeInTheDocument();
    });
  });

  it("передает состояние загрузки в форму создания", () => {
    setPageState({ isCreateLoading: true });
    render(<Habits />);

    fireEvent.click(screen.getByRole("button", { name: "Новая привычка" }));

    expect(screen.getByTestId("form-saving")).toHaveTextContent("true");
  });

  it("показывает ошибку создания и сохраняет форму открытой", async () => {
    mockCreateUnwrap.mockRejectedValue({
      data: { message: "Не удалось создать привычку" },
    });
    render(<Habits />);

    fireEvent.click(screen.getByRole("button", { name: "Новая привычка" }));
    fireEvent.click(screen.getByRole("button", { name: "Сохранить привычку" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Не удалось создать привычку",
    );
    expect(screen.getByTestId("create-habit-form")).toBeInTheDocument();
  });

  it("закрывает форму создания кнопкой отмены", () => {
    render(<Habits />);

    fireEvent.click(screen.getByRole("button", { name: "Новая привычка" }));
    fireEvent.click(screen.getByRole("button", { name: "Отменить привычку" }));

    expect(screen.queryByTestId("create-habit-form")).not.toBeInTheDocument();
  });

  it("добавляет отметку за правильную дату с timezone", async () => {
    setPageState({
      weekCompletions: {
        habits: [],
      },
    });
    render(<Habits />);

    fireEvent.click(screen.getByRole("button", { name: "Переключить habit-1" }));

    expect(mockMarkCompletion).toHaveBeenCalledWith({
      habitId: "habit-1",
      completedOn: "2026-12-23",
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
    await waitFor(() => {
      expect(screen.getByTestId("habit-1-pending")).toHaveTextContent("");
    });
  });

  it("удаляет отметку без timezone", async () => {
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

    fireEvent.click(screen.getByRole("button", { name: "Переключить habit-1" }));

    expect(mockRemoveCompletion).toHaveBeenCalledWith({
      habitId: "habit-1",
      completedOn: "2026-12-23",
    });
    await waitFor(() => {
      expect(screen.getByTestId("habit-1-pending")).toHaveTextContent("");
    });
  });

  it("показывает fallback-ошибку отметки", async () => {
    mockMarkUnwrap.mockRejectedValue({});
    render(<Habits />);

    fireEvent.click(screen.getByRole("button", { name: "Переключить habit-1" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Не удалось обновить отметку привычки",
    );
  });

  it("открывает диалог удаления выбранной привычки", () => {
    render(<Habits />);

    fireEvent.click(screen.getByRole("button", { name: "Удалить habit-1" }));

    expect(screen.getByRole("alertdialog")).toHaveTextContent("Читать");
  });

  it("отменяет удаление из диалога", () => {
    render(<Habits />);

    fireEvent.click(screen.getByRole("button", { name: "Удалить habit-1" }));
    fireEvent.click(screen.getByRole("button", { name: "Нет" }));

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(mockDeleteHabit).not.toHaveBeenCalled();
  });

  it("удаляет привычку после подтверждения и закрывает диалог", async () => {
    render(<Habits />);

    fireEvent.click(screen.getByRole("button", { name: "Удалить habit-1" }));
    fireEvent.click(screen.getByRole("button", { name: "Да" }));

    expect(mockDeleteHabit).toHaveBeenCalledWith("habit-1");
    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });
  });

  it("показывает состояние удаления и сохраняет диалог при ошибке", async () => {
    let resolveDelete: (() => void) | undefined;
    mockDeleteUnwrap.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveDelete = resolve;
        }),
    );
    render(<Habits />);

    fireEvent.click(screen.getByRole("button", { name: "Удалить habit-1" }));
    fireEvent.click(screen.getByRole("button", { name: "Да" }));

    expect(screen.getByTestId("delete-is-loading")).toHaveTextContent("true");
    expect(screen.getByTestId("habit-1-deleting")).toHaveTextContent("true");
    resolveDelete?.();

    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });
  });

  it("показывает API-ошибку удаления и оставляет диалог открытым", async () => {
    mockDeleteUnwrap.mockRejectedValue({
      data: { message: "Удаление временно недоступно" },
    });
    render(<Habits />);

    fireEvent.click(screen.getByRole("button", { name: "Удалить habit-1" }));
    fireEvent.click(screen.getByRole("button", { name: "Да" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Удаление временно недоступно",
    );
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
  });
});
