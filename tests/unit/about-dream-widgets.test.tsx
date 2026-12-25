import "@testing-library/jest-dom/jest-globals";

import React from "react";

import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { DashboardDream } from "../../src/features/aboutDream/boardDream";
import { PlanDream } from "../../src/features/aboutDream/planDream";
import {
  useGetDreamBoardQuery,
  useSaveDreamBoardMutation,
  useUpdateTaskMutation,
} from "../../src/services/dreamsApi";

jest.mock("../../src/services/dreamsApi", () => ({
  getApiErrorMessage: (_error: unknown, fallback: string) => fallback,
  useGetDreamBoardQuery: jest.fn(),
  useSaveDreamBoardMutation: jest.fn(),
  useUpdateTaskMutation: jest.fn(),
}));

const planStages = [
  {
    id: "stage-1",
    dream_id: "dream-1",
    title: "Подготовка",
    stage_order: 1,
    status: "in_progress",
    progress: 50,
    updated_at: null,
    tasks: [
      {
        id: "task-1",
        stage_id: "stage-1",
        title: "Выбрать помещение",
        description: null,
        is_completed: true,
        is_ai_generated: false,
        deadline: null,
        task_order: 1,
        updated_at: null,
      },
      {
        id: "task-2",
        stage_id: "stage-1",
        title: "Составить бюджет",
        description: null,
        is_completed: false,
        is_ai_generated: false,
        deadline: null,
        task_order: 2,
        updated_at: null,
      },
    ],
  },
];

beforeEach(() => {
  jest.mocked(useUpdateTaskMutation).mockReturnValue([
    jest.fn().mockReturnValue({ unwrap: () => Promise.resolve({}) }),
  ] as unknown as ReturnType<typeof useUpdateTaskMutation>);
});

afterEach(() => {
  jest.clearAllMocks();
});

describe("PlanDream", () => {
  it("сохраняет выполнение задачи и обновляет общий прогресс", async () => {
    const updateTask = jest.fn().mockReturnValue({ unwrap: () => Promise.resolve({}) });
    const onProgressChange = jest.fn();
    jest.mocked(useUpdateTaskMutation).mockReturnValue([
      updateTask,
    ] as unknown as ReturnType<typeof useUpdateTaskMutation>);

    render(
      <PlanDream
        dreamId="dream-1"
        stages={planStages}
        onProgressChange={onProgressChange}
      />,
    );

    fireEvent.click(screen.getAllByRole("checkbox")[1]);

    await waitFor(() => {
      expect(updateTask).toHaveBeenCalledWith({
        id: "task-2",
        dreamId: "dream-1",
        is_completed: true,
      });
      expect(onProgressChange).toHaveBeenLastCalledWith(100);
    });

    expect(screen.getByText("100%", { selector: "span" })).toBeInTheDocument();
    expect(screen.getByText("2 / 2")).toBeInTheDocument();
  });
});

describe("DashboardDream", () => {
  it("добавляет заметку и сохраняет её на доске", async () => {
    const saveDreamBoard = jest.fn().mockReturnValue({
      unwrap: () => Promise.resolve({}),
    });

    jest.mocked(useGetDreamBoardQuery).mockReturnValue({
      currentData: { items: [], isSaved: false },
      isSuccess: true,
      isFetching: false,
      isError: false,
      refetch: jest.fn(),
    } as unknown as ReturnType<typeof useGetDreamBoardQuery>);
    jest.mocked(useSaveDreamBoardMutation).mockReturnValue([
      saveDreamBoard,
      { isLoading: false },
    ] as unknown as ReturnType<typeof useSaveDreamBoardMutation>);

    render(<DashboardDream dreamId="dream-1" />);

    fireEvent.click(screen.getByRole("button", { name: /Заметка/ }));
    expect(screen.getByText("Новая заметка")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Сохранить" }));

    await waitFor(() => {
      expect(saveDreamBoard).toHaveBeenCalledWith(
        expect.objectContaining({
          dreamId: "dream-1",
          items: expect.arrayContaining([
            expect.objectContaining({
              type: "sticker",
              title: "Новая заметка",
              content: "Добавьте свою мысль...",
            }),
          ]),
        }),
      );
    });
    expect(await screen.findByRole("status")).toHaveTextContent("Доска сохранена");
  });
});
