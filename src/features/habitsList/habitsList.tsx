import React, { useState } from "react";

import * as S from "./habitsList.styles";
import { AiBadge } from "../../components/aiBadge";

export interface HabitItem {
  id: string;
  title: string;
  completedCount: number;
  dreamId: string | null;
  isAiGenerated?: boolean;
  dreamTitle?: string;
  dreamImageUrl?: string | null;
  /** 7 булевых значений: Пн, Вт, Ср, Чт, Пт, Сб, Вс */
  weekDays: boolean[];
}

interface HabitsListProps {
  habits?: HabitItem[];
  onToggleDay?: (habitId: string, dayIndex: number, nextCompleted: boolean) => void;
  onDeleteHabit?: (habit: HabitItem) => void;
  deletingHabitId?: string;
  pendingDayKey?: string;
}

const WEEK_DAY_LABELS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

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
  habits = [],
  onToggleDay,
  onDeleteHabit,
  deletingHabitId,
  pendingDayKey,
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
          completedCount: Math.max(0, item.completedCount + (nextCompleted ? 1 : -1)),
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
                  {habit.isAiGenerated && <AiBadge>ИИ</AiBadge>}
                  {habit.dreamTitle && (
                    <S.DreamTag title={habit.dreamTitle}>
                      <S.DreamTagText>{habit.dreamTitle}</S.DreamTagText>
                    </S.DreamTag>
                  )}
                </S.HabitTitleRow>
                <S.CompletionText>{getCompletionText(habit.completedCount)}</S.CompletionText>
              </S.HabitTextGroup>
              {onDeleteHabit && (
                <S.DeleteHabitButton
                  type="button"
                  title={`Удалить привычку «${habit.title}»`}
                  aria-label={`Удалить привычку «${habit.title}»`}
                  disabled={deletingHabitId === habit.id}
                  onClick={() => onDeleteHabit(habit)}
                >
                  {deletingHabitId === habit.id ? (
                    <S.DeleteSpinner />
                  ) : (
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <polyline points="3 6 5 6 21 6" />
                      <path d="M19 6l-1 14H6L5 6" />
                      <path d="M9 6V3h6v3" />
                    </svg>
                  )}
                </S.DeleteHabitButton>
              )}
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
                    disabled={pendingDayKey === `${habit.id}:${dayIndex}`}
                    onClick={() => handleDayClick(habit.id, dayIndex)}
                  >
                    {pendingDayKey === `${habit.id}:${dayIndex}` ? (
                      <S.SmallSpinner />
                    ) : completed ? (
                      "✓"
                    ) : (
                      dayLabel
                    )}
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

export interface HabitDeleteDialogProps {
  habit: HabitItem | null;
  isDeleting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const HabitDeleteDialog: React.FC<HabitDeleteDialogProps> = ({
  habit,
  isDeleting,
  onConfirm,
  onCancel,
}) => {
  if (!habit) return null;

  return (
    <S.ConfirmBackdrop
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isDeleting) onCancel();
      }}
    >
      <S.ConfirmDialog role="alertdialog" aria-modal="true" aria-labelledby="delete-habit-title">
        <S.ConfirmTitle id="delete-habit-title">dot уточняет</S.ConfirmTitle>
        <S.ConfirmText>Хотите удалить привычку «{habit.title}»?</S.ConfirmText>
        <S.ConfirmActions>
          <S.ConfirmCancelButton type="button" onClick={onCancel} disabled={isDeleting}>
            Нет
          </S.ConfirmCancelButton>
          <S.ConfirmDeleteButton type="button" onClick={onConfirm} disabled={isDeleting}>
            {isDeleting ? (
              <>
                <S.DeleteSpinner />
                Удаление...
              </>
            ) : (
              "Да"
            )}
          </S.ConfirmDeleteButton>
        </S.ConfirmActions>
      </S.ConfirmDialog>
    </S.ConfirmBackdrop>
  );
};

export default HabitsList;
