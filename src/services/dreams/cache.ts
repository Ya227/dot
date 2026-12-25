import { habitsApi } from "../habitsApi";

import type { Dispatch } from "@reduxjs/toolkit";

export const refreshHabitsAfterChange = async (
  _arg: unknown,
  { dispatch, queryFulfilled }: { dispatch: Dispatch; queryFulfilled: Promise<unknown> },
) => {
  try {
    await queryFulfilled;
  } catch {
    return;
  }
  dispatch(
    habitsApi.util.invalidateTags([
      { type: "Habit", id: "LIST" },
      { type: "HabitCompletion", id: "LIST" },
      { type: "HabitActivity", id: "LIST" },
    ]),
  );
};

export const invalidatePlan = (
  _result: unknown,
  error: unknown,
  { dreamId }: { dreamId: string },
) =>
  error
    ? []
    : [
        { type: "Dream" as const, id: dreamId },
        { type: "Plan" as const, id: dreamId },
      ];
