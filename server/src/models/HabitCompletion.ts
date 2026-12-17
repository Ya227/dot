import pool from "./database";

export interface IHabitCompletion {
  habit_id: string;
  completed_on: string;
  created_at: Date;
}

export interface IDailyHabitActivity {
  date: string;
  completion_count: number;
  active_habit_count: number;
}

export interface IHabitCompletionSummary {
  habit_id: string;
  completed_on: string[];
  completion_count: number;
}

interface IDailyHabitActivityRow extends Omit<
  IDailyHabitActivity,
  "completion_count" | "active_habit_count"
> {
  completion_count: string;
  active_habit_count: string;
}

interface IHabitCompletionSummaryRow extends Omit<
  IHabitCompletionSummary,
  "completed_on" | "completion_count"
> {
  completed_on: string[] | null;
  completion_count: string;
}

export class HabitCompletionModel {
  static async markCompleted(
    habitId: string,
    userId: string,
    completedOn: string,
    timeZone: string,
  ): Promise<IHabitCompletion | "inactive" | "invalid_date" | undefined> {
    const query = `
      WITH owned AS (
        SELECT id, is_active FROM habits WHERE id = $1 AND user_id = $2 FOR UPDATE
      ), saved AS (
        INSERT INTO habit_completions (habit_id, completed_on)
        SELECT id, $3::date FROM owned
        WHERE is_active AND $3::date <= (CURRENT_TIMESTAMP AT TIME ZONE $4)::date
          AND EXISTS (
            SELECT 1 FROM habit_activity_periods p WHERE p.habit_id = owned.id
              AND p.started_at < (($3::date + 1)::timestamp AT TIME ZONE $4)
              AND (p.ended_at IS NULL OR p.ended_at > ($3::date::timestamp AT TIME ZONE $4))
          )
        ON CONFLICT (habit_id, completed_on)
        DO UPDATE SET completed_on = EXCLUDED.completed_on
        RETURNING habit_id, TO_CHAR(completed_on, 'YYYY-MM-DD') AS completed_on, created_at
      )
      SELECT owned.is_active, saved.* FROM owned LEFT JOIN saved ON saved.habit_id = owned.id;
    `;
    const result = await pool.query(query, [habitId, userId, completedOn, timeZone]);
    const row = result.rows[0];
    if (!row) return undefined;
    if (!row.is_active) return "inactive";
    if (!row.habit_id) return "invalid_date";
    return { habit_id: row.habit_id, completed_on: row.completed_on, created_at: row.created_at };
  }

  static async removeCompletion(
    habitId: string,
    userId: string,
    completedOn: string,
  ): Promise<boolean> {
    const query = `
      DELETE FROM habit_completions AS completion
      USING habits AS habit
      WHERE completion.habit_id = habit.id
        AND habit.id = $1
        AND habit.user_id = $2
        AND completion.completed_on = $3::date;
    `;
    const result = await pool.query(query, [habitId, userId, completedOn]);
    return result.rowCount !== 0;
  }

  static async getDailyActivity(
    userId: string,
    from: string,
    to: string,
    timeZone: string,
  ): Promise<IDailyHabitActivity[]> {
    const query = `
      WITH days AS (
        SELECT $1::date + n AS date FROM generate_series(0, $2::date - $1::date) AS n
      ), active_days AS (
        SELECT DISTINCT days.date, h.id
        FROM days
        JOIN habit_activity_periods p
          ON p.started_at < ((days.date + 1)::timestamp AT TIME ZONE $4)
          AND (p.ended_at IS NULL OR p.ended_at > (days.date::timestamp AT TIME ZONE $4))
        JOIN habits h ON h.id = p.habit_id AND h.user_id = $3
        WHERE days.date <= (CURRENT_TIMESTAMP AT TIME ZONE $4)::date
      )
      SELECT
        TO_CHAR(days.date, 'YYYY-MM-DD') AS date,
        COUNT(c.habit_id)::text AS completion_count,
        COUNT(a.id)::text AS active_habit_count
      FROM days
      LEFT JOIN active_days a ON a.date = days.date
      LEFT JOIN habit_completions c ON c.habit_id = a.id AND c.completed_on = days.date
      GROUP BY days.date
      ORDER BY days.date;
    `;
    const result = await pool.query<IDailyHabitActivityRow>(query, [from, to, userId, timeZone]);
    return result.rows.map((row) => ({
      date: row.date,
      completion_count: Number(row.completion_count),
      active_habit_count: Number(row.active_habit_count),
    }));
  }

  static async getCompletionSummary(
    userId: string,
    from: string,
    to: string,
  ): Promise<IHabitCompletionSummary[]> {
    const query = `
      SELECT
        habit.id AS habit_id,
        COALESCE(
          ARRAY_AGG(TO_CHAR(completion.completed_on, 'YYYY-MM-DD')
            ORDER BY completion.completed_on)
            FILTER (WHERE completion.completed_on BETWEEN $2::date AND $3::date),
          ARRAY[]::text[]
        ) AS completed_on,
        COUNT(completion.habit_id)::text AS completion_count
      FROM habits AS habit
      LEFT JOIN habit_completions AS completion ON completion.habit_id = habit.id
      WHERE habit.user_id = $1
      GROUP BY habit.id, habit.created_at
      ORDER BY habit.created_at DESC;
    `;
    const result = await pool.query<IHabitCompletionSummaryRow>(query, [userId, from, to]);
    return result.rows.map((row) => ({
      habit_id: row.habit_id,
      completed_on: row.completed_on ?? [],
      completion_count: Number(row.completion_count),
    }));
  }
}
