import "@testing-library/jest-dom/jest-globals";

import React from "react";

import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen, within } from "@testing-library/react";

import {
  DailyHabitActivityItem,
  HabitsActivityDashboard,
} from "../../src/features/habitsActivityDashboard/habitsActivityDashboard";

const dailyActivity: DailyHabitActivityItem[] = [
  {
    day: 21,
    dateLabel: "21 дек.",
    completedCount: 1,
    totalCount: 2,
    completedHabitTitles: ["Читать"],
  },
  {
    day: 22,
    dateLabel: "22 дек.",
    completedCount: 3,
    totalCount: 4,
    completedHabitTitles: ["Читать", "Медитировать", "Бегать"],
  },
  {
    day: 23,
    dateLabel: "23 дек.",
    completedCount: 0,
    totalCount: 2,
  },
];

describe("Статистика привычек за месяц", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-12-22T12:00:00"));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("показывает месяц, за который загружена статистика", () => {
    render(<HabitsActivityDashboard monthLabel="декабрь 2026" dailyActivity={dailyActivity} />);

    expect(screen.getByRole("heading", { name: "Активность за месяц" })).toBeInTheDocument();
    expect(screen.getByText("декабрь 2026")).toBeInTheDocument();
  });

  it("выбирает сегодняшний день при открытии статистики", () => {
    render(<HabitsActivityDashboard dailyActivity={dailyActivity} />);

    expect(screen.getByRole("status")).toHaveTextContent("22 дек.: 3 из 4 привычки");
    expect(screen.getByText("75% выполнено")).toBeInTheDocument();
  });

  it("показывает нулевой прогресс при выборе дня без отметок", () => {
    render(<HabitsActivityDashboard dailyActivity={dailyActivity} />);

    fireEvent.click(screen.getByRole("button", { name: "23 дек.: выполнено 0 из 2" }));

    expect(screen.getByRole("status")).toHaveTextContent("23 дек.: 0 из 2 привычки");
    expect(screen.getByText("0% выполнено")).toBeInTheDocument();
  });

  it("показывает выполненные привычки выбранного дня", () => {
    render(<HabitsActivityDashboard dailyActivity={dailyActivity} />);

    fireEvent.click(screen.getByRole("button", { name: /^Привычки/ }));

    const dialog = screen.getByRole("dialog", { name: "Выполненные привычки" });
    expect(within(dialog).getByText("22 дек.")).toBeInTheDocument();
    expect(within(dialog).getByText("Читать")).toBeInTheDocument();
    expect(within(dialog).getByText("Медитировать")).toBeInTheDocument();
    expect(within(dialog).getByText("Бегать")).toBeInTheDocument();
  });

  it("сообщает, что за выбранный день нет выполненных привычек", () => {
    render(<HabitsActivityDashboard dailyActivity={dailyActivity} />);

    fireEvent.click(screen.getByRole("button", { name: "23 дек.: выполнено 0 из 2" }));
    fireEvent.click(screen.getByRole("button", { name: /^Привычки/ }));

    expect(screen.getByRole("dialog")).toHaveTextContent("В этот день привычки не выполнены");
  });

  it("закрывает окно по кнопке «Закрыть»", () => {
    render(<HabitsActivityDashboard dailyActivity={dailyActivity} />);

    fireEvent.click(screen.getByRole("button", { name: /^Привычки/ }));
    fireEvent.click(screen.getByRole("button", { name: "Закрыть" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("закрывает окно клавишей Escape", () => {
    render(<HabitsActivityDashboard dailyActivity={dailyActivity} />);

    fireEvent.click(screen.getByRole("button", { name: /^Привычки/ }));
    fireEvent.keyDown(document, { key: "Escape" });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("закрывает окно при нажатии на фон и оставляет его открытым при нажатии внутри", () => {
    const { container } = render(<HabitsActivityDashboard dailyActivity={dailyActivity} />);

    fireEvent.click(screen.getByRole("button", { name: /^Привычки/ }));

    const dialog = screen.getByRole("dialog");
    fireEvent.mouseDown(dialog);
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    const backdrop = container.querySelector('[role="presentation"]');
    expect(backdrop).not.toBeNull();
    fireEvent.mouseDown(backdrop!);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("пересчитывает выбранный день при изменении данных", () => {
    const { rerender } = render(
      <HabitsActivityDashboard
        dailyActivity={[
          {
            day: 21,
            dateLabel: "21 дек.",
            completedCount: 1,
            totalCount: 1,
          },
        ]}
      />,
    );

    rerender(
      <HabitsActivityDashboard
        dailyActivity={[
          {
            day: 22,
            dateLabel: "22 дек.",
            completedCount: 2,
            totalCount: 3,
          },
        ]}
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent("22 дек.: 2 из 3 привычки");
  });
});
