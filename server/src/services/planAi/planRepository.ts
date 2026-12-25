import { AppError } from "../../middleware/errorHandler";
import { IPlanStage, IPlanTask, PlanStageModel, PlanTaskModel } from "../../models";

import type { ExistingPlanStage, PlanDraft } from "./types";
import type { PoolClient } from "pg";
interface StageRow extends IPlanStage {
  tasks?: IPlanTask[];
}

const normalizePlanDate = (value: Date | string | null): string | null => {
  if (!value) return null;
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;

  const date = value instanceof Date ? value : new Date(value);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
};

export async function applyRevisedPlan(client: PoolClient, dreamId: string, draft: PlanDraft) {
  await client.query(
    `DELETE FROM plan_tasks pt
       USING plan_stages ps
       WHERE pt.stage_id = ps.id AND ps.dream_id = $1 AND pt.is_completed = FALSE`,
    [dreamId],
  );
  await client.query(
    `DELETE FROM plan_stages ps
       WHERE ps.dream_id = $1
         AND NOT EXISTS (SELECT 1 FROM plan_tasks pt WHERE pt.stage_id = ps.id)`,
    [dreamId],
  );
  await client.query(
    `UPDATE plan_stages
       SET status = 'completed', progress = 100, updated_at = CURRENT_TIMESTAMP
       WHERE dream_id = $1`,
    [dreamId],
  );

  const retainedStages = await loadStages(client, dreamId);
  const nextOrder = retainedStages.reduce(
    (maxOrder, stage) => Math.max(maxOrder, stage.stage_order),
    0,
  );
  await insertStages(client, dreamId, draft, nextOrder + 1);
  await updateDreamProgress(client, dreamId);
}

async function insertStages(
  client: PoolClient,
  dreamId: string,
  draft: PlanDraft,
  startingOrder: number,
) {
  for (const [stageIndex, stageDraft] of draft.stages.entries()) {
    const stage = await PlanStageModel.create(
      dreamId,
      stageDraft.title,
      startingOrder + stageIndex,
      client,
    );
    for (const [taskIndex, taskDraft] of stageDraft.tasks.entries()) {
      await PlanTaskModel.create(
        stage.id,
        taskDraft.title,
        taskDraft.description,
        taskIndex + 1,
        taskDraft.deadline ?? undefined,
        true,
        client,
      );
    }
  }
}

async function updateDreamProgress(client: PoolClient, dreamId: string) {
  const result = await client.query<{ total: string; completed: string }>(
    `SELECT COUNT(*)::text AS total,
              COUNT(*) FILTER (WHERE pt.is_completed)::text AS completed
       FROM plan_tasks pt
       JOIN plan_stages ps ON ps.id = pt.stage_id
       WHERE ps.dream_id = $1`,
    [dreamId],
  );
  const total = Number(result.rows[0]?.total || 0);
  const completed = Number(result.rows[0]?.completed || 0);
  const progress = total ? Math.round((completed / total) * 100) : 0;
  await client.query(
    "UPDATE dreams SET progress = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2",
    [progress, dreamId],
  );
}

export async function lockDream(client: PoolClient, dreamId: string, userId: string) {
  const result = await client.query<{ id: string }>(
    "SELECT id FROM dreams WHERE id = $1 AND user_id = $2 FOR UPDATE",
    [dreamId, userId],
  );
  if (result.rows.length === 0) {
    throw new AppError("Мечта не найдена", 404, "DREAM_NOT_FOUND");
  }
}

export async function loadStages(
  client: PoolClient,
  dreamId: string,
): Promise<ExistingPlanStage[]> {
  const stageResult = await client.query<StageRow>(
    `SELECT * FROM plan_stages
       WHERE dream_id = $1
       ORDER BY stage_order ASC
       FOR UPDATE`,
    [dreamId],
  );
  const stages = stageResult.rows.map((stage) => ({ ...stage, tasks: [] as IPlanTask[] }));
  if (stages.length === 0) return stages;

  const tasksResult = await client.query<IPlanTask>(
    `SELECT * FROM plan_tasks
       WHERE stage_id = ANY($1::uuid[])
       ORDER BY stage_id, task_order ASC
       FOR UPDATE`,
    [stages.map((stage) => stage.id)],
  );
  const stagesById = new Map(stages.map((stage) => [stage.id, stage]));
  for (const task of tasksResult.rows) {
    stagesById.get(task.stage_id)?.tasks.push(task);
  }
  return stages;
}

export function planFingerprint(stages: ExistingPlanStage[]): string {
  return JSON.stringify(
    stages.map((stage) => ({
      id: stage.id,
      title: stage.title,
      stage_order: stage.stage_order,
      status: stage.status,
      progress: stage.progress,
      updated_at: new Date(stage.updated_at).toISOString(),
      tasks: stage.tasks.map((task) => ({
        id: task.id,
        title: task.title,
        description: task.description,
        is_completed: task.is_completed,
        deadline: normalizePlanDate(task.deadline),
        task_order: task.task_order,
        updated_at: new Date(task.updated_at).toISOString(),
      })),
    })),
  );
}
