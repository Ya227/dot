import React, { useState } from "react";

import * as S from "./habitsList.styles";

export interface HabitItem {
  id: string;
  title: string;
  completedCount: number;
  /** Заглушка связи привычки с мечтой */
  dreamId: string | null;
  dreamTitle?: string;
  /** Заглушка фото мечты слева */
  dreamImageUrl?: string | null;
  /** 7 булевых значений: Пн, Вт, Ср, Чт, Пт, Сб, Вс */
  weekDays: boolean[];
}

interface HabitsListProps {
  habits?: HabitItem[];
  onToggleDay?: (habitId: string, dayIndex: number, nextCompleted: boolean) => void;
}

const WEEK_DAY_LABELS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

export const MOCK_HABITS: HabitItem[] = [
  {
    id: "habit-1",
    title: "Читать 20 минут",
    completedCount: 12,
    dreamId: "dream-stub-1",
    dreamTitle: "Мечта #1 (заглушка)",
    dreamImageUrl: null,
    weekDays: [true, true, true, true, true, false, false],
  },
  {
    id: "habit-2",
    title: "Утренняя йога",
    completedCount: 8,
    dreamId: "dream-stub-2",
    dreamTitle: "Мечта #2 (заглушка)",
    dreamImageUrl: null,
    weekDays: [true, true, false, true, true, true, false],
  },
  {
    id: "habit-3",
    title: "Практика благодарности",
    completedCount: 21,
    dreamId: "dream-stub-1",
    dreamTitle: "Мечта #1 (заглушка)",
    dreamImageUrl: null,
    weekDays: [true, true, true, true, true, true, false],
  },
  {
    id: "habit-4",
    title: "15 минут для мечты",
    completedCount: 5,
    dreamId: "dream-stub-3",
    dreamTitle: "Котокафе (заглушка)",
    dreamImageUrl: null,
    weekDays: [false, true, true, true, false, true, false],
  },
];

const getCompletionText = (count: number): string => {
  const safeCount = Math.max(0, Math.floor(count));
  const mod10 = safeCount % 10;
  const mod100 = safeCount % 100;

  const word =
    mod100 >= 11 && mod100 <= 19
      ? "раз"
      : mod10 === 1
        ? "раз"
        : mod10 >= 2 && mod10 <= 4
          ? "раза"
          : "раз";

  return `Выполнено ${safeCount} ${word}`;
};

const DreamPlaceholderIcon: React.FC = () => (
  <svg
    width="22"
    height="22"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="3" y="3" width="18" height="18" rx="4" />
    <circle cx="8.5" cy="8.5" r="1.5" />
    <polyline points="21 15 16 10 5 21" />
  </svg>
);

export const HabitsList: React.FC<HabitsListProps> = ({
  habits = MOCK_HABITS,
  onToggleDay,
}) => {
  const [localHabits, setLocalHabits] = useState<HabitItem[]>(habits);

  const items = onToggleDay ? habits : localHabits;

  const handleDayClick = (habitId: string, dayIndex: number) => {
    const target = items.find((item) => item.id === habitId);
    if (!target) {
      return;
    }

    const nextCompleted = !target.weekDays[dayIndex];

    if (onToggleDay) {
      onToggleDay(habitId, dayIndex, nextCompleted);
      return;
    }

    setLocalHabits((prev) =>
      prev.map((item) => {
        if (item.id !== habitId) {
          return item;
        }
        const updatedDays = item.weekDays.map((done, idx) =>
          idx === dayIndex ? nextCompleted : done,
        );
        return {
          ...item,
          completedCount: Math.max(
            0,
            item.completedCount + (nextCompleted ? 1 : -1),
          ),
          weekDays: updatedDays,
        };
      }),
    );
  };

  return (
    <S.CardContainer aria-label="Список привычек">
      <S.TableGrid>
        <S.HeaderRow>
          <S.HeaderLabel>Привычки</S.HeaderLabel>
          {WEEK_DAY_LABELS.map((dayLabel) => (
            <S.DayHeader key={dayLabel}>{dayLabel}</S.DayHeader>
          ))}
        </S.HeaderRow>

        {items.map((habit) => (
          <S.HabitRow key={habit.id}>
            <S.HabitInfo>
              <S.DreamThumbBox hasImage={Boolean(habit.dreamImageUrl)}>
                {habit.dreamImageUrl ? (
                  <S.DreamThumbImage
                    src={habit.dreamImageUrl}
                    alt={habit.dreamTitle || `Фото мечты для ${habit.title}`}
                  />
                ) : (
                  <DreamPlaceholderIcon />
                )}
              </S.DreamThumbBox>

              <S.HabitTextGroup>
                <S.HabitTitleRow>
                  <S.HabitTitle>{habit.title}</S.HabitTitle>
                  {habit.dreamTitle && (
                    <S.DreamTag title={habit.dreamTitle}>{habit.dreamTitle}</S.DreamTag>
                  )}
                </S.HabitTitleRow>
                <S.CompletionText>{getCompletionText(habit.completedCount)}</S.CompletionText>
              </S.HabitTextGroup>
            </S.HabitInfo>

            {WEEK_DAY_LABELS.map((dayLabel, dayIndex) => {
              const completed = Boolean(habit.weekDays[dayIndex]);

              return (
                <S.DayCell key={`${habit.id}-${dayLabel}`}>
                  <S.DayToggleButton
                    type="button"
                    completed={completed}
                    aria-label={`${habit.title}, ${dayLabel}: ${
                      completed ? "выполнено" : "не выполнено"
                    }`}
                    aria-pressed={completed}
                    onClick={() => handleDayClick(habit.id, dayIndex)}
                  >
                    {completed ? "✓" : dayLabel}
                  </S.DayToggleButton>
                </S.DayCell>
              );
            })}
          </S.HabitRow>
        ))}
      </S.TableGrid>
    </S.CardContainer>
  );
};

export default HabitsList;