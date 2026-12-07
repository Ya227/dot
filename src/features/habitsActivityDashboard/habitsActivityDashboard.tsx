import React, { useMemo, useState } from "react";

import * as S from "./habitsActivityDashboard.styles";

export interface DailyHabitActivityItem {
  day: number;
  dateLabel: string;
  completedCount: number;
  totalCount: number;
  isPeak?: boolean;
}

interface HabitsActivityDashboardProps {
  title?: string;
  monthLabel?: string;
  completionPercent?: number;
  dailyActivity?: DailyHabitActivityItem[];
  onSelectDay?: (item: DailyHabitActivityItem) => void;
}

const MOCK_DAILY_ACTIVITY: DailyHabitActivityItem[] = [
  { day: 1, dateLabel: "1 апр", completedCount: 2, totalCount: 5 },
  { day: 2, dateLabel: "2 апр", completedCount: 3, totalCount: 5 },
  { day: 3, dateLabel: "3 апр", completedCount: 2, totalCount: 5 },
  { day: 4, dateLabel: "4 апр", completedCount: 3, totalCount: 4 },
  { day: 5, dateLabel: "5 апр", completedCount: 3, totalCount: 5 },
  { day: 6, dateLabel: "6 апр", completedCount: 4, totalCount: 5 },
  { day: 7, dateLabel: "7 апр", completedCount: 3, totalCount: 5 },
  { day: 8, dateLabel: "8 апр", completedCount: 4, totalCount: 5 },
  { day: 9, dateLabel: "9 апр", completedCount: 3, totalCount: 5 },
  { day: 10, dateLabel: "10 апр", completedCount: 4, totalCount: 5 },
  { day: 11, dateLabel: "11 апр", completedCount: 4, totalCount: 6 },
  { day: 12, dateLabel: "12 апр", completedCount: 4, totalCount: 5 },
  { day: 13, dateLabel: "13 апр", completedCount: 4, totalCount: 5 },
  { day: 14, dateLabel: "14 апр", completedCount: 5, totalCount: 6 },
  { day: 15, dateLabel: "15 апр", completedCount: 3, totalCount: 5 },
  { day: 16, dateLabel: "16 апр", completedCount: 4, totalCount: 5 },
  { day: 17, dateLabel: "17 апр", completedCount: 4, totalCount: 5 },
  { day: 18, dateLabel: "18 апр", completedCount: 4, totalCount: 6 },
  { day: 19, dateLabel: "19 апр", completedCount: 5, totalCount: 6 },
  { day: 20, dateLabel: "20 апр", completedCount: 4, totalCount: 5 },
  { day: 21, dateLabel: "21 апр", completedCount: 5, totalCount: 5, isPeak: true },
  { day: 22, dateLabel: "22 апр", completedCount: 4, totalCount: 5 },
  { day: 23, dateLabel: "23 апр", completedCount: 4, totalCount: 5 },
  { day: 24, dateLabel: "24 апр", completedCount: 4, totalCount: 5 },
  { day: 25, dateLabel: "25 апр", completedCount: 5, totalCount: 6 },
  { day: 26, dateLabel: "26 апр", completedCount: 4, totalCount: 5 },
  { day: 27, dateLabel: "27 апр", completedCount: 4, totalCount: 5 },
  { day: 28, dateLabel: "28 апр", completedCount: 5, totalCount: 6 },
];

const AXIS_TICK_DAYS = new Set([1, 7, 14, 21, 28]);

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
  monthLabel = "Апрель 2025",
  completionPercent = 82,
  dailyActivity = MOCK_DAILY_ACTIVITY,
  onSelectDay,
}) => {
  const defaultSelectedDay = useMemo(() => {
    const peak = dailyActivity.find((item) => item.isPeak);
    return peak ? peak.day : (dailyActivity[0]?.day ?? null);
  }, [dailyActivity]);

  const [selectedDay, setSelectedDay] = useState<number | null>(defaultSelectedDay);

  const activeItem = useMemo(
    () => dailyActivity.find((item) => item.day === selectedDay) ?? null,
    [dailyActivity, selectedDay],
  );
  const chartColumns = `repeat(${Math.max(1, dailyActivity.length)}, minmax(0, 1fr))`;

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
              </strong>{" "}
              (заглушка)
            </S.SelectedDaySummary>
          )}
          <S.CompletionBadge>{completionPercent}% выполнено</S.CompletionBadge>
        </S.HeaderRight>
      </S.TopHeader>

      <S.ChartContainer>
        <S.ChartBody>
          <S.BarsRow style={{ gridTemplateColumns: chartColumns }}>
            {dailyActivity.map((item) => {
              const ratio = item.totalCount > 0 ? item.completedCount / item.totalCount : 0;
              const heightPercent = Math.round(ratio * 100);
              const isSelected = item.day === selectedDay;
              const isHighlighted = Boolean(item.isPeak);

              return (
                <S.BarButton
                  key={item.day}
                  type="button"
                  heightPercent={heightPercent}
                  highlighted={isHighlighted}
                  selected={isSelected}
                  title={`${item.dateLabel}: выполнено ${item.completedCount} из ${item.totalCount} (заглушка)`}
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
                visible={AXIS_TICK_DAYS.has(item.day)}
                alignment={
                  index === 0
                    ? "start"
                    : index === dailyActivity.length - 1
                      ? "end"
                      : "center"
                }
              >
                {item.dateLabel}
              </S.AxisTickLabel>
            ))}
          </S.AxisLabelsRow>
        </S.ChartBody>
      </S.ChartContainer>
    </S.DashboardCard>
  );
};

export default HabitsActivityDashboard;