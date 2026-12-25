import { PoolClient } from "pg";

import pool from "./database";

export async function changePlan<T>(
  target: "task" | "stage" | "deleteStage",
  id: string,
  userId: string,
  change: (client: PoolClient) => Promise<T | undefined>,
): Promise<T | undefined> {
  const client = await pool.connect();
  let transactionStarted = false;
  try {
    await client.query("BEGIN");
    transactionStarted = true;

    const contextResult = await client.query<{ stage_id: string; dream_id: string }>(
      target === "task"
        ? `SELECT pt.stage_id, ps.dream_id
         FROM plan_tasks pt
         JOIN plan_stages ps ON ps.id = pt.stage_id
         JOIN dreams d ON d.id = ps.dream_id
         WHERE pt.id = $1 AND d.user_id = $2
         FOR UPDATE OF d`
        : `SELECT ps.id AS stage_id, ps.dream_id
          FROM plan_stages ps JOIN dreams d ON d.id = ps.dream_id
          WHERE ps.id = $1 AND d.user_id = $2 FOR UPDATE OF d`,
      [id, userId],
    );
    const context = contextResult.rows[0];
    if (!context) {
      await client.query("COMMIT");
      transactionStarted = false;
      return undefined;
    }

    const result = await change(client);
    if (result === undefined) {
      await client.query("COMMIT");
      transactionStarted = false;
      return undefined;
    }

    if (target !== "deleteStage") {
      const stageResult = await client.query<{ dream_id: string }>(
        `WITH task_stats AS (
           SELECT COUNT(*) AS total,
             COUNT(*) FILTER (WHERE is_completed) AS completed
           FROM plan_tasks
           WHERE stage_id = $1
         )
         UPDATE plan_stages ps
         SET progress = CASE
               WHEN task_stats.total = 0 THEN 0
               ELSE ROUND(100.0 * task_stats.completed / task_stats.total)::int
             END,
             status = CASE
               WHEN task_stats.total = 0 OR task_stats.completed = 0 THEN 'pending'
               WHEN task_stats.completed = task_stats.total THEN 'completed'
               ELSE 'in_progress'
             END,
             updated_at = CURRENT_TIMESTAMP
         FROM task_stats
         WHERE ps.id = $1
         RETURNING ps.dream_id`,
        [context.stage_id],
      );
      if (!stageResult.rows[0]) {
        throw new Error("Не удалось обновить прогресс этапа задачи");
      }
    }
    await client.query(
      `WITH task_stats AS (
           SELECT COUNT(pt.id) AS total,
             COUNT(pt.id) FILTER (WHERE pt.is_completed) AS completed
           FROM plan_stages ps
           LEFT JOIN plan_tasks pt ON pt.stage_id = ps.id
           WHERE ps.dream_id = $1
         )
         UPDATE dreams d
         SET progress = CASE
               WHEN task_stats.total = 0 THEN 0
               ELSE ROUND(100.0 * task_stats.completed / task_stats.total)::int
             END,
             updated_at = CURRENT_TIMESTAMP
         FROM task_stats
         WHERE d.id = $1 AND d.user_id = $2`,
      [context.dream_id, userId],
    );

    await client.query("COMMIT");
    transactionStarted = false;
    return result;
  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Не удалось откатить обновление задачи:", rollbackError);
      }
    }
    throw error;
  } finally {
    client.release();
  }
}
