import React, { useMemo, useState } from "react";

import styled from "@emotion/styled";

import WelcomeHabits from "../components/welcomeHabits/welcomeHabits";
import CreateHabitForm, { HabitFormData } from "../features/createHabitForm/createHabitForm";
import {
  HabitsActivityDashboard,
  DailyHabitActivityItem,
} from "../features/habitsActivityDashboard/habitsActivityDashboard";
import HabitsList, {
  HabitDeleteDialog,
  HabitItem,
} from "../features/habitsList/habitsList";
import {
  getApiErrorMessage,
  useGetDreamsQuery,
} from "../services/dreamsApi";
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
  const {
    data: serverHabits = [],
    isLoading: isHabitsLoading,
  } = useGetHabitsQuery();

  const weekRange = useMemo(() => {
    const now = new Date();
    const monday = new Date(now);
    const day = now.getDay();
    monday.setDate(now.getDate() - (day === 0 ? 6 : day - 1));
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    const format = (date: Date) => {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, "0");
      const dayNumber = String(date.getDate()).padStart(2, "0");
      return `${year}-${month}-${dayNumber}`;
    };
    return { from: format(monday), to: format(sunday) };
  }, []);

  const monthRange = useMemo(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    const format = (date: Date) =>
      `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
        date.getDate(),
      ).padStart(2, "0")}`;
    return { from: format(start), to: format(end) };
  }, []);

  const { data: completions } = useGetHabitCompletionsQuery(weekRange);
  const { data: monthCompletions } = useGetHabitCompletionsQuery(monthRange);
  const { data: activity, isSuccess: isActivityLoaded } = useGetHabitActivityQuery(monthRange);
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
        dreamTitle: dream?.title,
        dreamImageUrl: dream?.image_url,
        weekDays: Array.from({ length: 7 }, (_, index) => {
          const date = new Date(monday);
          date.setDate(monday.getDate() + index);
          const completedOn = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
            2,
            "0",
          )}-${String(date.getDate()).padStart(2, "0")}`;
          return completedDates.has(completedOn);
        }),
      };
    });
  }, [completions, dreams, serverHabits, weekRange]);

  const dailyActivity = useMemo<DailyHabitActivityItem[]>(() => {
    if (!activity) return [];
    const habitTitleById = new Map(
      serverHabits.map((habit) => [habit.id, habit.title]),
    );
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

  const monthLabel = new Date().toLocaleDateString("ru-RU", {
    month: "long",
    year: "numeric",
  });

  const handleToggleDay = async (habitId: string, dayIndex: number, nextCompleted: boolean) => {
    const dayKey = `${habitId}:${dayIndex}`;
    setPendingDayKey(dayKey);
    const monday = new Date(`${weekRange.from}T12:00:00`);
    monday.setDate(monday.getDate() + dayIndex);
    const completedOn = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(
      2,
      "0",
    )}-${String(monday.getDate()).padStart(2, "0")}`;
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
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
      {isHabitsLoading ? (
        <p>Загрузка привычек...</p>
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
      {isActivityLoaded && (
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
