import React, { useMemo, useState } from "react";

import * as S from "./weekProgress.styles";
import { MobileStatsDialog } from "../../components/MobileStatsDialog";
import { localDate, useCalendar } from "../../services/calendar";
import { useGetHabitActivityQuery } from "../../services/habitsApi";

interface DayStatus {
  day: string;
  dateNum: number | string;
  status: "completed" | "active" | "pending";
}

interface WeekProgressProps {
  dateRange?: string;
  days?: DayStatus[];
  completedStepsText?: string;
}

export const WeekProgress: React.FC<WeekProgressProps> = ({
  dateRange,
  days,
  completedStepsText,
}) => {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const { weekRange, monday, sunday, today } = useCalendar();
  const query = useGetHabitActivityQuery({
    ...weekRange,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });

  const activity = query.isFetching ? query.currentData : query.data;
  const isLoading = query.isLoading || (query.isFetching && !activity);

  const calculated = useMemo(() => {
    const activityByDate = new Map(
      (activity?.daily_activity ?? []).map((item) => [item.date, item.completion_count > 0]),
    );

    const labels = ["П", "В", "С", "Ч", "П", "С", "В"];
    const calculatedDays: DayStatus[] = [];

    for (let index = 0; index < 7; index += 1) {
      const date = new Date(monday);
      date.setDate(monday.getDate() + index);
      const dateValue = localDate(date);
      const isToday =
        date.getFullYear() === today.getFullYear() &&
        date.getMonth() === today.getMonth() &&
        date.getDate() === today.getDate();

      calculatedDays.push({
        day: labels[index],
        dateNum: date.getDate(),
        status: activityByDate.get(dateValue) ? "completed" : isToday ? "active" : "pending",
      });
    }

    const completedCount = calculatedDays.filter((item) => item.status === "completed").length;
    return { days: calculatedDays, completedCount };
  }, [activity, monday, today]);

  const getDaysText = (count: number): string => {
    const mod10 = count % 10;
    const mod100 = count % 100;
    if (mod100 >= 11 && mod100 <= 19) return "дней";
    if (mod10 === 1) return "день";
    if (mod10 >= 2 && mod10 <= 4) return "дня";
    return "дней";
  };

  const displayDays = days ?? calculated.days;
  const completedCount = completedStepsText ? null : calculated.completedCount;
  const displayDateRange =
    dateRange ??
    (() => {
      const startMonth = monday.toLocaleDateString("ru-RU", { month: "short" });
      const endMonth = sunday.toLocaleDateString("ru-RU", { month: "short" });
      const start = monday.getDate();
      const end = sunday.getDate();
      return startMonth === endMonth
        ? `${start}-${end} ${startMonth}`
        : `${start} ${startMonth} - ${end} ${endMonth}`;
    })();
  const displayCompletedText =
    completedStepsText ??
    (isLoading
      ? "Загружаем активность..."
      : `${completedCount} ${getDaysText(completedCount ?? 0)} из 7 дней`);

  const cardContent =
    query.isError && days === undefined ? (
      <div role="alert">
        Не удалось загрузить активность за неделю.{" "}
        <button type="button" onClick={() => query.refetch()}>
          Повторить
        </button>
      </div>
    ) : (
      <>
        <S.HeaderRow>
          <S.Title>Эта неделя</S.Title>
          <S.DateRange>{displayDateRange}</S.DateRange>
        </S.HeaderRow>

        <S.DaysGrid>
          {displayDays.map((item, index) => (
            <S.DayItem key={index}>
              <S.DayLabel>{item.day}</S.DayLabel>
              <S.DayCircle
                completed={item.status === "completed"}
                active={item.status === "active"}
              >
                {item.status === "completed" ? (
                  <svg viewBox="0 0 24 24" fill="none" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                ) : (
                  item.dateNum
                )}
              </S.DayCircle>
            </S.DayItem>
          ))}
        </S.DaysGrid>

        <S.Divider />

        <S.FooterInfo>
          <S.StepsTitle>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
              <polyline points="17 6 23 6 23 12" />
            </svg>
            <span>{displayCompletedText}</span>
          </S.StepsTitle>
        </S.FooterInfo>
      </>
    );

  return (
    <>
      <S.WeekContainer>{cardContent}</S.WeekContainer>
      <S.MobileWeekButton
        type="button"
        aria-label="Открыть прогресс за неделю"
        aria-haspopup="dialog"
        onClick={() => setIsMobileOpen(true)}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="4" width="18" height="17" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18" />
          <path d="m8 15 2 2 5-5" />
        </svg>
      </S.MobileWeekButton>
      {isMobileOpen && (
        <MobileStatsDialog label="Прогресс за неделю" onClose={() => setIsMobileOpen(false)}>
          <S.MobileWeekCard>{cardContent}</S.MobileWeekCard>
        </MobileStatsDialog>
      )}
    </>
  );
};

export default WeekProgress;
