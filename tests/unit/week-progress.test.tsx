import "@testing-library/jest-dom/jest-globals";

import React from "react";

import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react";

import { WeekProgress } from "../../src/features/weekProgress/weekProgress";
import { HabitActivityResponse, useGetHabitActivityQuery } from "../../src/services/habitsApi";

jest.mock("../../src/services/habitsApi", () => ({
  useGetHabitActivityQuery: jest.fn(),
}));

const mockedUseGetHabitActivityQuery = jest.mocked(useGetHabitActivityQuery);
const TODAY = "2026-12-22";

const activityResponse = (
  dates: Array<{ date: string; completion_count: number }>,
): HabitActivityResponse => ({
  from: "2026-12-21",
  to: "2026-12-27",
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

describe("WeekProgress", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(`${TODAY}T12:00:00`));
    setQueryResult({ data: activityResponse([]) });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("отображает неделю из семи дней с датами от понедельника до воскресенья", () => {
    setQueryResult({ data: activityResponse([]) });

    render(<WeekProgress />);

    expect(screen.getByText("Эта неделя")).toBeInTheDocument();
    expect(screen.getByText("21-27 дек.")).toBeInTheDocument();
    expect(screen.getAllByText(/^[ПВСЧ]$/)).toHaveLength(7);
    for (const date of ["21", "22", "23", "24", "25", "26", "27"]) {
      expect(screen.getByText(date)).toBeInTheDocument();
    }
  });

  it("помечает выполненные дни и текущий день без активности", () => {
    setQueryResult({
      data: activityResponse([
        { date: "2026-12-21", completion_count: 1 },
        { date: "2026-12-23", completion_count: 2 },
      ]),
    });

    render(<WeekProgress />);

    expect(screen.queryByText("21")).not.toBeInTheDocument();
    expect(screen.getByText("22")).toBeInTheDocument();
    expect(screen.queryByText("23")).not.toBeInTheDocument();
    expect(screen.getByText("24")).toBeInTheDocument();
  });

  it("считает количество дней с выполненной активностью и склоняет слово «день»", () => {
    setQueryResult({
      data: activityResponse([
        { date: "2026-12-21", completion_count: 1 },
        { date: "2026-12-23", completion_count: 1 },
      ]),
    });

    render(<WeekProgress />);

    expect(screen.getByText("2 дня из 7 дней")).toBeInTheDocument();
  });

  it("показывает сообщение загрузки, пока активность загружается", () => {
    setQueryResult({ isLoading: true });

    render(<WeekProgress />);

    expect(screen.getByText("Загружаем активность...")).toBeInTheDocument();
  });

  it("использует переданный диапазон дат", () => {
    setQueryResult({ data: activityResponse([]) });

    render(<WeekProgress dateRange="1-7 янв." />);

    expect(screen.getByText("1-7 янв.")).toBeInTheDocument();
  });

  it("использует переданные дни вместо рассчитанных", () => {
    setQueryResult({ data: activityResponse([]) });

    render(
      <WeekProgress
        days={[
          { day: "X", dateNum: 99, status: "pending" },
          { day: "Y", dateNum: 100, status: "active" },
        ]}
      />,
    );

    expect(screen.getByText("X")).toBeInTheDocument();
    expect(screen.getByText("99")).toBeInTheDocument();
    expect(screen.getByText("Y")).toBeInTheDocument();
    expect(screen.getByText("100")).toBeInTheDocument();
    expect(screen.queryByText("21")).not.toBeInTheDocument();
  });

  it("использует переданный текст выполненных дней", () => {
    setQueryResult({
      data: activityResponse([{ date: "2026-12-21", completion_count: 1 }]),
    });

    render(<WeekProgress completedStepsText="Ваша цель на неделю выполнена" />);

    expect(screen.getByText("Ваша цель на неделю выполнена")).toBeInTheDocument();
    expect(screen.queryByText("1 день из 7 дней")).not.toBeInTheDocument();
  });

  it("запрашивает активность с границами текущей недели и часовым поясом", () => {
    render(<WeekProgress />);

    expect(mockedUseGetHabitActivityQuery).toHaveBeenCalledWith({
      from: "2026-12-21",
      to: "2026-12-27",
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
  });

  it("считает неделю с понедельника, когда текущий день — воскресенье", () => {
    jest.setSystemTime(new Date("2027-01-03T12:00:00"));

    render(<WeekProgress />);

    expect(mockedUseGetHabitActivityQuery).toHaveBeenCalledWith({
      from: "2026-12-28",
      to: "2027-01-03",
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
  });

  it("открывает мобильный диалог и закрывает его кнопкой", () => {
    render(<WeekProgress />);

    fireEvent.click(screen.getByLabelText("Открыть прогресс за неделю"));
    expect(screen.getByLabelText("Прогресс за неделю")).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("Закрыть"));
    expect(screen.queryByLabelText("Прогресс за неделю")).not.toBeInTheDocument();
  });

  it("закрывает мобильный диалог клавишей Escape", () => {
    render(<WeekProgress />);
    fireEvent.click(screen.getByLabelText("Открыть прогресс за неделю"));

    fireEvent.keyDown(document, { key: "Escape" });

    expect(screen.queryByLabelText("Прогресс за неделю")).not.toBeInTheDocument();
  });

  it("закрывает мобильный диалог кликом по фону, но не по содержимому", () => {
    render(<WeekProgress />);
    fireEvent.click(screen.getByLabelText("Открыть прогресс за неделю"));

    fireEvent.mouseDown(screen.getByLabelText("Прогресс за неделю"));
    expect(screen.getByLabelText("Прогресс за неделю")).toBeInTheDocument();

    fireEvent.mouseDown(screen.getByRole("presentation", { hidden: true }));
    expect(screen.queryByLabelText("Прогресс за неделю")).not.toBeInTheDocument();
  });
});
