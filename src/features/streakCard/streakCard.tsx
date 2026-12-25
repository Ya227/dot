import React, { useMemo, useState } from "react";

import * as S from "./streakCard.styles";
import { MobileStatsDialog } from "../../components/MobileStatsDialog";
import { localDate, useCalendar } from "../../services/calendar";
import { useGetHabitActivityQuery } from "../../services/habitsApi";

interface StreakCardProps {
  daysCount?: number;
  subtitle?: string;
  description?: string;
}

const getDaysWord = (count: number): string => {
  const safeCount = Math.max(0, Math.floor(count));
  const mod10 = safeCount % 10;
  const mod100 = safeCount % 100;

  if (mod100 >= 11 && mod100 <= 19) return "дней";
  if (mod10 === 1) return "день";
  if (mod10 >= 2 && mod10 <= 4) return "дня";
  return "дней";
};

export const StreakCard: React.FC<StreakCardProps> = ({
  daysCount,
  subtitle = "Текущая серия",
  description,
}) => {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const { today } = useCalendar();
  const start = new Date(today);
  start.setDate(today.getDate() - 365);
  const query = useGetHabitActivityQuery({
    from: localDate(start),
    to: localDate(today),
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });

  const activity = query.isFetching ? query.currentData : query.data;
  const isLoading = query.isLoading || (query.isFetching && !activity);

  const calculatedDays = useMemo(() => {
    if (!activity) return 0;

    const activeDates = new Map(
      activity.daily_activity.map((item) => [item.date, item.completion_count > 0]),
    );

    const cursor = new Date(`${activity.to}T12:00:00`);
    const todayValue = `${activity.to}`;

    if (!activeDates.get(todayValue)) {
      cursor.setDate(cursor.getDate() - 1);
    }

    let streak = 0;
    while (true) {
      const dateValue = localDate(cursor);

      if (!activeDates.get(dateValue)) break;
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }

    return streak;
  }, [activity]);

  const streakDays = daysCount ?? calculatedDays;
  const streakDescription =
    description ??
    (isLoading
      ? "Загружаем серию..."
      : streakDays > 0
        ? "Хотя бы одна привычка выполнялась каждый день."
        : "Начните с одной выполненной привычки.");

  const cardContent =
    query.isError && daysCount === undefined ? (
      <div role="alert">
        Не удалось загрузить серию привычек.{" "}
        <button type="button" onClick={() => query.refetch()}>
          Повторить
        </button>
      </div>
    ) : (
      <>
        <S.IconWrapper>
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
          </svg>
        </S.IconWrapper>
        <S.ContentWrapper>
          <S.Subtitle>{subtitle}</S.Subtitle>
          <S.Title>
            {isLoading && daysCount === undefined
              ? "..."
              : `${streakDays} ${getDaysWord(streakDays)} подряд`}
          </S.Title>
          <S.Description>{streakDescription}</S.Description>
        </S.ContentWrapper>
      </>
    );

  return (
    <>
      <S.StreakContainer>{cardContent}</S.StreakContainer>
      <S.MobileStreakButton
        type="button"
        aria-label="Открыть серию привычек"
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
          <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
        </svg>
      </S.MobileStreakButton>
      {isMobileOpen && (
        <MobileStatsDialog label="Серия привычек" onClose={() => setIsMobileOpen(false)}>
          <S.MobileStreakCard>{cardContent}</S.MobileStreakCard>
        </MobileStatsDialog>
      )}
    </>
  );
};

export default StreakCard;
