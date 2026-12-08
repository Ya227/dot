import React, { useState } from "react";

import styled from "@emotion/styled";

import WelcomeHabits from "../components/welcomeHabits/welcomeHabits";
import CreateHabitForm, { HabitFormData } from "../features/createHabitForm/createHabitForm";
import { HabitsActivityDashboard } from "../features/habitsActivityDashboard/habitsActivityDashboard";
import HabitsList, { HabitItem, MOCK_HABITS } from "../features/habitsList/habitsList";


const PageContainer = styled.div`
  max-width: 1280px;
  margin: 0 auto;
  padding: 48px 40px 0;
`;

function Habits() {
  const [habits, setHabits] = useState<HabitItem[]>(MOCK_HABITS);
  const [isCreateFormOpen, setIsCreateFormOpen] = useState(false);

  const handleToggleDay = (habitId: string, dayIndex: number, nextCompleted: boolean) => {
    setHabits((previousHabits) =>
      previousHabits.map((habit) =>
        habit.id === habitId
          ? {
              ...habit,
              completedCount: Math.max(
                0,
                habit.completedCount + (nextCompleted ? 1 : -1),
              ),
              weekDays: habit.weekDays.map((completed, index) =>
                index === dayIndex ? nextCompleted : completed,
              ),
            }
          : habit,
      ),
    );
  };

  const handleCreateHabit = ({ title, dreamTitle }: HabitFormData) => {
    setHabits((previousHabits) => [
      {
        id: `habit-${Date.now()}`,
        title,
        completedCount: 0,
        dreamId: null,
        dreamTitle: dreamTitle || undefined,
        dreamImageUrl: null,
        weekDays: Array(7).fill(false),
      },
      ...previousHabits,
    ]);
    setIsCreateFormOpen(false);
  };

  return (
    <PageContainer>
      <WelcomeHabits onNewHabitClick={() => setIsCreateFormOpen(true)} />
      <HabitsList habits={habits} onToggleDay={handleToggleDay} />
      {isCreateFormOpen && (
        <CreateHabitForm
          onSubmit={handleCreateHabit}
          onCancel={() => setIsCreateFormOpen(false)}
        />
      )}
      <HabitsActivityDashboard />
    </PageContainer>
  );
}

export default Habits;
