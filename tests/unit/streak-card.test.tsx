import "@testing-library/jest-dom/jest-globals";

import React from "react";

import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react";

import { StreakCard } from "../../src/features/streakCard/streakCard";
import { useGetHabitActivityQuery } from "../../src/services/habitsApi";
import { HabitActivityResponse } from "../../src/services/habitsApi";

jest.mock("../../src/services/habitsApi", () => ({
  useGetHabitActivityQuery: jest.fn(),
}));

const mockedUseGetHabitActivityQuery = jest.mocked(useGetHabitActivityQuery);
const TODAY = "2026-12-22";

const activityResponse = (
  dates: Array<{ date: string; completion_count: number }>,
): HabitActivityResponse => ({
  from: "2025-12-22",
  to: TODAY,
  daily_activity: dates.map(({ date, completion_count }) => ({
    date,
    completion_count,
    active_habit_count: completion_count > 0 ? 1 : 0,
  })),
});

const setQueryResult = (result: { data?: HabitActivityResponse; isLoading?: boolean }) => {
  mockedUseGetHabitActivityQuery.mockReturnValue({
    data: result.data,
    isLoading: result.isLoading ?? false,
    refetch: jest.fn(),
  } as ReturnType<typeof useGetHabitActivityQuery>);
};

describe("StreakCard", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(`${TODAY}T12:00:00`));
    setQueryResult({ data: activityResponse([]) });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("показывает переданные заголовок и описание", () => {
    setQueryResult({ data: activityResponse([]) });

    render(<StreakCard subtitle="Моя серия" description="Продолжайте в том же духе" />);

    expect(screen.getByText("Моя серия")).toBeInTheDocument();
    expect(screen.getByText("Продолжайте в том же духе")).toBeInTheDocument();
  });

  it("показывает индикатор загрузки, пока данные серии загружаются", () => {
    setQueryResult({ isLoading: true });

    render(<StreakCard />);

    expect(screen.getByText("...")).toBeInTheDocument();
    expect(screen.getByText("Загружаем серию...")).toBeInTheDocument();
  });

  it("показывает нулевую серию и подсказку, если активности нет", () => {
    setQueryResult({ data: activityResponse([]) });

    render(<StreakCard />);

    expect(screen.getByText("0 дней подряд")).toBeInTheDocument();
    expect(screen.getByText("Начните с одной выполненной привычки.")).toBeInTheDocument();
  });

  it("считает последовательные активные дни, включая сегодня", () => {
    setQueryResult({
      data: activityResponse([
        { date: TODAY, completion_count: 1 },
        { date: "2026-12-21", completion_count: 2 },
        { date: "2026-12-20", completion_count: 1 },
        { date: "2026-12-19", completion_count: 0 },
      ]),
    });

    render(<StreakCard />);

    expect(screen.getByText("3 дня подряд")).toBeInTheDocument();
    expect(screen.getByText("Хотя бы одна привычка выполнялась каждый день.")).toBeInTheDocument();
  });

  it("продолжает серию со вчера, если сегодня активности нет", () => {
    setQueryResult({
      data: activityResponse([
        { date: TODAY, completion_count: 0 },
        { date: "2026-12-21", completion_count: 1 },
        { date: "2026-12-20", completion_count: 1 },
        { date: "2026-12-19", completion_count: 0 },
      ]),
    });

    render(<StreakCard />);

    expect(screen.getByText("2 дня подряд")).toBeInTheDocument();
  });

  it("использует daysCount вместо рассчитанного значения", () => {
    setQueryResult({ data: activityResponse([{ date: TODAY, completion_count: 1 }]) });

    render(<StreakCard daysCount={5} />);

    expect(screen.getByText("5 дней подряд")).toBeInTheDocument();
  });

  it.each([
    [1, "1 день подряд"],
    [2, "2 дня подряд"],
    [4, "4 дня подряд"],
    [11, "11 дней подряд"],
    [21, "21 день подряд"],
    [22, "22 дня подряд"],
  ])("правильно склоняет слово «день» для значения %i", (daysCount, expected) => {
    setQueryResult({ data: activityResponse([]) });

    render(<StreakCard daysCount={daysCount} />);

    expect(screen.getByText(expected)).toBeInTheDocument();
  });

  it("запрашивает активность за последний год с часовым поясом пользователя", () => {
    render(<StreakCard />);

    expect(mockedUseGetHabitActivityQuery).toHaveBeenCalledWith({
      from: "2025-12-22",
      to: TODAY,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
  });

  it("открывает мобильный диалог и закрывает его кнопкой", () => {
    render(<StreakCard />);

    fireEvent.click(screen.getByLabelText("Открыть серию привычек"));
    expect(screen.getByLabelText("Серия привычек")).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("Закрыть"));
    expect(screen.queryByLabelText("Серия привычек")).not.toBeInTheDocument();
  });

  it("закрывает мобильный диалог клавишей Escape", () => {
    render(<StreakCard />);
    fireEvent.click(screen.getByLabelText("Открыть серию привычек"));

    fireEvent.keyDown(document, { key: "Escape" });

    expect(screen.queryByLabelText("Серия привычек")).not.toBeInTheDocument();
  });

  it("закрывает мобильный диалог кликом по фону, но не по содержимому", () => {
    render(<StreakCard />);
    fireEvent.click(screen.getByLabelText("Открыть серию привычек"));

    fireEvent.mouseDown(screen.getByLabelText("Серия привычек"));
    expect(screen.getByLabelText("Серия привычек")).toBeInTheDocument();

    fireEvent.mouseDown(screen.getByRole("presentation", { hidden: true }));
    expect(screen.queryByLabelText("Серия привычек")).not.toBeInTheDocument();
  });
});
