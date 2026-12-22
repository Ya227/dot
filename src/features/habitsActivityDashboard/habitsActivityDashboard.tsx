import React, { useEffect, useMemo, useState } from "react";

import * as S from "./habitsActivityDashboard.styles";

export interface DailyHabitActivityItem {
  day: number;
  dateLabel: string;
  completedCount: number;
  totalCount: number;
  completedHabitTitles?: string[];
}

interface HabitsActivityDashboardProps {
  title?: string;
  monthLabel?: string;
  dailyActivity?: DailyHabitActivityItem[];
  onSelectDay?: (item: DailyHabitActivityItem) => void;
}

const getHabitsWord = (count: number): string => {
  const safeCount = Math.max(0, Math.floor(count));
  const mod10 = safeCount % 10;
  const mod100 = safeCount % 100;

  if (mod100 >= 11 && mod100 <= 19) {
    return "привычек";
  }
  if (mod10 === 1) {
    return "привычка";
  }
  if (mod10 >= 2 && mod10 <= 4) {
    return "привычки";
  }
  return "привычек";
};

export const HabitsActivityDashboard: React.FC<HabitsActivityDashboardProps> = ({
  title = "Активность за месяц",
  monthLabel = "",
  dailyActivity = [],
  onSelectDay,
}) => {
  const today = new Date().getDate();
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [selectedDay, setSelectedDay] = useState<number | null>(
    dailyActivity.find((item) => item.day === today)?.day ?? dailyActivity[0]?.day ?? null,
  );

  useEffect(() => {
    if (dailyActivity.length === 0) {
      setSelectedDay(null);
      setIsDetailsOpen(false);
      return;
    }
    setSelectedDay((current) =>
      current !== null && dailyActivity.some((item) => item.day === current)
        ? current
        : dailyActivity.find((item) => item.day === today)?.day ?? dailyActivity[0].day,
    );
  }, [dailyActivity, today]);

  useEffect(() => {
    if (!isDetailsOpen) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsDetailsOpen(false);
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isDetailsOpen]);

  const activeItem = useMemo(
    () => dailyActivity.find((item) => item.day === selectedDay) ?? null,
    [dailyActivity, selectedDay],
  );
  const chartColumns = `repeat(${Math.max(1, dailyActivity.length)}, minmax(0, 1fr))`;
  const selectedCompletionPercent =
    activeItem && activeItem.totalCount > 0
      ? Math.round((activeItem.completedCount / activeItem.totalCount) * 100)
      : 0;
  const lastDay =
    dailyActivity.length > 0
      ? dailyActivity[dailyActivity.length - 1].day
      : 28;
  const axisTickDays = useMemo(
    () => new Set([1, 7, 14, 21, lastDay]),
    [lastDay],
  );

  const handleBarSelect = (item: DailyHabitActivityItem) => {
    setSelectedDay(item.day);
    onSelectDay?.(item);
  };

  return (
    <S.DashboardCard aria-label={title}>
      <S.TopHeader>
        <S.TitleGroup>
          <S.SectionTitle>{title}</S.SectionTitle>
          <S.MonthLabel>{monthLabel}</S.MonthLabel>
        </S.TitleGroup>

        <S.HeaderRight>
          {activeItem && (
            <S.SelectedDaySummary role="status">
              {activeItem.dateLabel}:{" "}
              <strong>
                {activeItem.completedCount} из {activeItem.totalCount}{" "}
                {getHabitsWord(activeItem.totalCount)}
              </strong>
            </S.SelectedDaySummary>
          )}
          {activeItem && (
            <S.DetailsButton
              type="button"
              onClick={() => setIsDetailsOpen(true)}
              aria-haspopup="dialog"
            >
              Привычки
              {activeItem.completedCount > 0 && (
                <S.DetailsCount>{activeItem.completedCount}</S.DetailsCount>
              )}
            </S.DetailsButton>
          )}
          <S.CompletionBadge>{selectedCompletionPercent}% выполнено</S.CompletionBadge>
        </S.HeaderRight>
      </S.TopHeader>

      <S.ChartContainer>
        <S.ChartBody>
          <S.BarsRow style={{ gridTemplateColumns: chartColumns }}>
            {dailyActivity.map((item) => {
              const ratio = item.totalCount > 0 ? item.completedCount / item.totalCount : 0;
              const heightPercent = Math.round(ratio * 100);
              const isSelected = item.day === selectedDay;

              return (
                <S.BarButton
                  key={item.day}
                  type="button"
                  heightPercent={heightPercent}
                  selected={isSelected}
                  title={`${item.dateLabel}: выполнено ${item.completedCount} из ${item.totalCount}`}
                  aria-label={`${item.dateLabel}: выполнено ${item.completedCount} из ${item.totalCount}`}
                  aria-pressed={isSelected}
                  onClick={() => handleBarSelect(item)}
                />
              );
            })}
          </S.BarsRow>

          <S.AxisLabelsRow aria-hidden="true" style={{ gridTemplateColumns: chartColumns }}>
            {dailyActivity.map((item, index) => (
              <S.AxisTickLabel
                key={`label-${item.day}`}
                visible={axisTickDays.has(item.day)}
                mobileVisible={
                  item.day === 1 ||
                  item.day === Math.ceil(lastDay / 2) ||
                  item.day === lastDay
                }
                alignment={
                  index === 0 ? "start" : index === dailyActivity.length - 1 ? "end" : "center"
                }
                style={{ gridColumnStart: index + 1 }}
              >
                {item.dateLabel}
              </S.AxisTickLabel>
            ))}
          </S.AxisLabelsRow>
        </S.ChartBody>
      </S.ChartContainer>
      {isDetailsOpen && activeItem && (
        <S.DetailsBackdrop
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setIsDetailsOpen(false);
          }}
        >
          <S.DetailsDialog
            role="dialog"
            aria-modal="true"
            aria-labelledby="completed-habits-title"
          >
            <S.DetailsHeader>
              <S.DetailsTitle id="completed-habits-title">
                Выполненные привычки
              </S.DetailsTitle>
              <S.DetailsCloseButton
                type="button"
                aria-label="Закрыть"
                onClick={() => setIsDetailsOpen(false)}
              >
                ×
              </S.DetailsCloseButton>
            </S.DetailsHeader>
            <S.DetailsDate>{activeItem.dateLabel}</S.DetailsDate>
            {activeItem.completedHabitTitles && activeItem.completedHabitTitles.length > 0 ? (
              <S.ModalHabitsList>
                {activeItem.completedHabitTitles.map((title) => (
                  <S.ModalHabitItem key={title}>
                    <S.ModalHabitCheck>✓</S.ModalHabitCheck>
                    <span>{title}</span>
                  </S.ModalHabitItem>
                ))}
              </S.ModalHabitsList>
            ) : (
              <S.EmptyCompletedHabits>
                В этот день привычки не выполнены
              </S.EmptyCompletedHabits>
            )}
          </S.DetailsDialog>
        </S.DetailsBackdrop>
      )}
    </S.DashboardCard>
  );
};

export default HabitsActivityDashboard;
