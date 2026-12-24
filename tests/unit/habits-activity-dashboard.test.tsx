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

describe("HabitsActivityDashboard", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-12-22T12:00:00"));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("отображает заголовок и название месяца по умолчанию", () => {
    render(
      <HabitsActivityDashboard
        monthLabel="декабрь 2026"
        dailyActivity={dailyActivity}
      />,
    );

    expect(screen.getByRole("heading", { name: "Активность за месяц" })).toBeInTheDocument();
    expect(screen.getByText("декабрь 2026")).toBeInTheDocument();
  });

  it("использует переданные заголовок и название месяца", () => {
    render(
      <HabitsActivityDashboard
        title="Активность привычек"
        monthLabel="январь 2027"
        dailyActivity={dailyActivity}
      />,
    );

    expect(screen.getByRole("heading", { name: "Активность привычек" })).toBeInTheDocument();
    expect(screen.getByText("январь 2027")).toBeInTheDocument();
  });

  it("выбирает день с сегодняшней датой при инициализации", () => {
    render(<HabitsActivityDashboard dailyActivity={dailyActivity} />);

    expect(screen.getByRole("status")).toHaveTextContent(
      "22 дек.: 3 из 4 привычки",
    );
    expect(screen.getByText("75% выполнено")).toBeInTheDocument();
  });

  it("выбирает первый день, если сегодня нет в массиве", () => {
    render(
      <HabitsActivityDashboard
        dailyActivity={[
          {
            day: 1,
            dateLabel: "1 дек.",
            completedCount: 1,
            totalCount: 1,
          },
          {
            day: 2,
            dateLabel: "2 дек.",
            completedCount: 0,
            totalCount: 3,
          },
        ]}
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent("1 дек.: 1 из 1 привычка");
  });

  it("клик по столбцу обновляет выбранный день и вызывает callback", () => {
    const onSelectDay = jest.fn();
    render(
      <HabitsActivityDashboard
        dailyActivity={dailyActivity}
        onSelectDay={onSelectDay}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "23 дек.: выполнено 0 из 2" }));

    expect(onSelectDay).toHaveBeenCalledWith(dailyActivity[2]);
    expect(screen.getByRole("status")).toHaveTextContent("23 дек.: 0 из 2 привычки");
    expect(screen.getByText("0% выполнено")).toBeInTheDocument();
  });

  it("отмечает aria-pressed для выбранного столбца", () => {
    render(<HabitsActivityDashboard dailyActivity={dailyActivity} />);

    expect(
      screen.getByRole("button", { name: "22 дек.: выполнено 3 из 4" }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      screen.getByRole("button", { name: "21 дек.: выполнено 1 из 2" }),
    ).toHaveAttribute("aria-pressed", "false");
  });

  it.each([
    [1, "привычка"],
    [2, "привычки"],
    [4, "привычки"],
    [5, "привычек"],
    [11, "привычек"],
    [21, "привычка"],
    [22, "привычки"],
  ])("правильно склоняет слово привычка для count=%i", (count, word) => {
    render(
      <HabitsActivityDashboard
        dailyActivity={[
          {
            day: 22,
            dateLabel: "22 дек.",
            completedCount: 0,
            totalCount: count,
          },
        ]}
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent(word);
  });

  it("обрабатывает отрицательное количество и completedCount больше totalCount", () => {
    render(
      <HabitsActivityDashboard
        dailyActivity={[
          {
            day: 22,
            dateLabel: "22 дек.",
            completedCount: 8,
            totalCount: -2,
          },
        ]}
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent("22 дек.: 8 из -2 привычек");
    expect(screen.getByText("0% выполнено")).toBeInTheDocument();
  });

  it("показывает сообщение для пустого массива", () => {
    render(<HabitsActivityDashboard monthLabel="декабрь 2026" />);

    expect(screen.getByLabelText("Активность за месяц")).toBeInTheDocument();
    expect(screen.getByText("0% выполнено")).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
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

  it("показывает пустое состояние диалога без выполненных привычек", () => {
    render(<HabitsActivityDashboard dailyActivity={dailyActivity} />);

    fireEvent.click(screen.getByRole("button", { name: "23 дек.: выполнено 0 из 2" }));
    fireEvent.click(screen.getByRole("button", { name: /^Привычки/ }));

    expect(screen.getByRole("dialog")).toHaveTextContent(
      "В этот день привычки не выполнены",
    );
  });

  it("закрывает модальное окно кнопкой Закрыть", () => {
    render(<HabitsActivityDashboard dailyActivity={dailyActivity} />);

    fireEvent.click(screen.getByRole("button", { name: /^Привычки/ }));
    fireEvent.click(screen.getByRole("button", { name: "Закрыть" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("закрывает модальное окно клавишей Escape", () => {
    render(<HabitsActivityDashboard dailyActivity={dailyActivity} />);

    fireEvent.click(screen.getByRole("button", { name: /^Привычки/ }));
    fireEvent.keyDown(document, { key: "Escape" });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("закрывает модальное окно кликом по фону и не закрывает кликом внутри", () => {
    const { container } = render(
      <HabitsActivityDashboard dailyActivity={dailyActivity} />,
    );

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

  it("сбрасывает модальное окно при удалении всех данных", () => {
    const { rerender } = render(
      <HabitsActivityDashboard dailyActivity={dailyActivity} />,
    );

    fireEvent.click(screen.getByRole("button", { name: /^Привычки/ }));
    rerender(<HabitsActivityDashboard dailyActivity={[]} />);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
