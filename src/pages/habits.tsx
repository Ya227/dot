import React, { useMemo, useState } from "react";

import styled from "@emotion/styled";

import WelcomeHabits from "../components/welcomeHabits/welcomeHabits";
import CreateHabitForm, { HabitFormData } from "../features/createHabitForm/createHabitForm";
import {
  HabitsActivityDashboard,
  DailyHabitActivityItem,
} from "../features/habitsActivityDashboard/habitsActivityDashboard";
import HabitsList, { HabitDeleteDialog, HabitItem } from "../features/habitsList/habitsList";
import { localDate, useCalendar } from "../services/calendar";
import { getApiErrorMessage, useGetDreamsQuery } from "../services/dreamsApi";
import {
  useCreateHabitMutation,
  useDeleteHabitMutation,
  useGetHabitActivityQuery,
  useGetHabitCompletionsQuery,
  useGetHabitsQuery,
  useMarkHabitCompletionMutation,
  useRemoveHabitCompletionMutation,
} from "../services/habitsApi";

const PageContainer = styled.div`
  max-width: 1280px;
  margin: 0 auto;
  padding: var(--page-spacing) var(--page-gutter);

  @media (max-width: 600px) {
    padding-top: 24px;
    padding-bottom: 32px;
  }
`;

const ActionError = styled.p`
  margin: -20px 0 20px;
  padding: 12px 14px;
  border: 1px solid #fecaca;
  border-radius: 12px;
  background: #fef2f2;
  color: #b91c1c;
  line-height: 1.4;

  @media (max-width: 600px) {
    margin: -16px 0 16px;
    font-size: 0.9rem;
  }
`;

function Habits() {
  const [isCreateFormOpen, setIsCreateFormOpen] = useState(false);
  const [actionError, setActionError] = useState("");
  const [deletingHabitId, setDeletingHabitId] = useState("");
  const [habitToDelete, setHabitToDelete] = useState<HabitItem | null>(null);
  const [pendingDayKey, setPendingDayKey] = useState("");

  const { data: dreams = [] } = useGetDreamsQuery();
  const list = useGetHabitsQuery();
  const { data: serverHabits = [] } = list;

  const { today, weekRange, monthRange } = useCalendar();
  const week = useGetHabitCompletionsQuery(weekRange);
  const month = useGetHabitCompletionsQuery(monthRange);
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  // HabitController defaults to Moscow when timeZone is omitted.
  const stats = useGetHabitActivityQuery(
    timeZone === "Europe/Moscow" ? monthRange : { ...monthRange, timeZone },
  );
  const completions = week.isFetching ? week.currentData : week.data;
  const monthCompletions = month.isFetching ? month.currentData : month.data;
  const activity = stats.isFetching ? stats.currentData : stats.data;
  const failures = [
    { query: list, label: "список привычек" },
    { query: week, label: "отметки за неделю" },
    { query: month, label: "отметки за месяц" },
    { query: stats, label: "статистику" },
  ].filter(({ query }) => query.isError);
  const [createHabit, { isLoading: isCreateHabitLoading }] = useCreateHabitMutation();
  const [deleteHabit] = useDeleteHabitMutation();
  const [markCompletion] = useMarkHabitCompletionMutation();
  const [removeCompletion] = useRemoveHabitCompletionMutation();

  const habits = useMemo<HabitItem[]>(() => {
    const completedByHabit = new Map(
      (completions?.habits ?? []).map((item) => [item.habit_id, item]),
    );
    const dreamById = new Map(dreams.map((dream) => [dream.id, dream]));

    return serverHabits.map((habit) => {
      const completion = completedByHabit.get(habit.id);
      const dream = habit.dream_id ? dreamById.get(habit.dream_id) : undefined;
      const completedDates = new Set(completion?.completed_on ?? []);
      const monday = new Date(`${weekRange.from}T12:00:00`);

      return {
        id: habit.id,
        title: habit.title,
        completedCount: completion?.completion_count ?? 0,
        dreamId: habit.dream_id,
        isAiGenerated: habit.is_ai_generated,
        dreamTitle: dream?.title,
        dreamImageUrl: dream?.image_url,
        weekDays: Array.from({ length: 7 }, (_, index) => {
          const date = new Date(monday);
          date.setDate(monday.getDate() + index);
          const completedOn = localDate(date);
          return completedDates.has(completedOn);
        }),
      };
    });
  }, [completions, dreams, serverHabits, weekRange]);

  const dailyActivity = useMemo<DailyHabitActivityItem[]>(() => {
    if (!activity) return [];
    const habitTitleById = new Map(serverHabits.map((habit) => [habit.id, habit.title]));
    return activity.daily_activity.map((item) => {
      const date = new Date(`${item.date}T12:00:00`);
      const completedHabitTitles = (monthCompletions?.habits ?? [])
        .filter((habit) => habit.completed_on.includes(item.date))
        .map((habit) => habitTitleById.get(habit.habit_id))
        .filter((title): title is string => Boolean(title));
      return {
        day: date.getDate(),
        dateLabel: date.toLocaleDateString("ru-RU", { day: "numeric", month: "short" }),
        completedCount: item.completion_count,
        totalCount: item.active_habit_count,
        completedHabitTitles,
      };
    });
  }, [activity, monthCompletions, serverHabits]);

  const monthLabel = today.toLocaleDateString("ru-RU", {
    month: "long",
    year: "numeric",
  });

  const handleToggleDay = async (habitId: string, dayIndex: number, nextCompleted: boolean) => {
    if (!completions || week.isError || list.isError) return;
    const dayKey = `${habitId}:${dayIndex}`;
    setPendingDayKey(dayKey);
    const monday = new Date(`${weekRange.from}T12:00:00`);
    monday.setDate(monday.getDate() + dayIndex);
    const completedOn = localDate(monday);
    setActionError("");
    try {
      if (nextCompleted) {
        await markCompletion({ habitId, completedOn, timeZone }).unwrap();
      } else {
        await removeCompletion({ habitId, completedOn }).unwrap();
      }
    } catch (error) {
      setActionError(getApiErrorMessage(error, "Не удалось обновить отметку привычки"));
    } finally {
      setPendingDayKey("");
    }
  };

  const handleCreateHabit = async ({ title, dreamId }: HabitFormData) => {
    setActionError("");
    try {
      await createHabit({
        title,
        dream_id: dreamId,
      }).unwrap();
      setIsCreateFormOpen(false);
    } catch (error) {
      setActionError(getApiErrorMessage(error, "Не удалось создать привычку"));
    }
  };

  const handleDeleteHabit = async (habit: HabitItem) => {
    setHabitToDelete(habit);
  };

  const confirmDeleteHabit = async () => {
    if (!habitToDelete) return;
    const habit = habitToDelete;
    setActionError("");
    setDeletingHabitId(habit.id);
    try {
      await deleteHabit(habit.id).unwrap();
      setHabitToDelete(null);
    } catch (error) {
      setActionError(getApiErrorMessage(error, "Не удалось удалить привычку"));
    } finally {
      setDeletingHabitId("");
    }
  };

  return (
    <PageContainer>
      <WelcomeHabits onNewHabitClick={() => setIsCreateFormOpen(true)} />
      {actionError && <ActionError role="alert">{actionError}</ActionError>}
      {failures.length > 0 && (
        <ActionError role="alert">
          Не удалось загрузить {failures.map(({ label }) => label).join(", ")}.{" "}
          <button type="button" onClick={() => failures.forEach(({ query }) => query.refetch())}>
            Повторить
          </button>
        </ActionError>
      )}
      {list.isError || week.isError ? null : list.isLoading ||
        week.isLoading ||
        (week.isFetching && !completions) ? (
        <p>Загрузка привычек...</p>
      ) : habits.length === 0 ? (
        <p>У вас пока нет привычек.</p>
      ) : (
        <HabitsList
          habits={habits}
          onToggleDay={handleToggleDay}
          onDeleteHabit={handleDeleteHabit}
          deletingHabitId={deletingHabitId}
          pendingDayKey={pendingDayKey}
        />
      )}
      {isCreateFormOpen && (
        <CreateHabitForm
          dreams={dreams.map((dream) => ({ id: dream.id, title: dream.title }))}
          onSubmit={handleCreateHabit}
          onCancel={() => setIsCreateFormOpen(false)}
          isSaving={isCreateHabitLoading}
        />
      )}
      {!list.isError &&
        !stats.isError &&
        !month.isError &&
        (stats.isLoading || month.isLoading) && <p>Загрузка статистики...</p>}
      {stats.isSuccess &&
        !month.isError &&
        !month.isLoading &&
        !list.isError &&
        !list.isLoading && (
          <HabitsActivityDashboard monthLabel={monthLabel} dailyActivity={dailyActivity} />
        )}
      <HabitDeleteDialog
        habit={habitToDelete}
        isDeleting={Boolean(deletingHabitId)}
        onConfirm={confirmDeleteHabit}
        onCancel={() => setHabitToDelete(null)}
      />
    </PageContainer>
  );
}

export default Habits;
