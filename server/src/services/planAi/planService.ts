import { Pool, PoolClient } from "pg";

import { getPlanGenerationProvider } from "./index";
import { ExistingPlanStage, PlanDraft, PlanGenerationProvider } from "./types";
import { AppError } from "../../middleware/errorHandler";
import { DreamModel, IPlanStage, IPlanTask } from "../../models";
import pool from "../../models/database";

type ProviderFactory = () => PlanGenerationProvider;

interface StageRow extends IPlanStage {
  tasks?: IPlanTask[];
}

export class PlanAiService {
  constructor(
    private readonly providerFactory: ProviderFactory = getPlanGenerationProvider,
    private readonly database: Pool = pool,
  ) {}

  async generate(dreamId: string, userId: string) {
    const dream = await DreamModel.findByIdWithPlanForUser(dreamId, userId);
    if (!dream) {
      throw new AppError("Мечта не найдена", 404, "DREAM_NOT_FOUND");
    }
    if (dream.stages.length > 0) {
      throw new AppError(
        "У мечты уже есть план; используйте корректировку",
        409,
        "PLAN_ALREADY_EXISTS",
      );
    }

    const provider = this.providerFactory();
    const draft = await provider.generatePlan(dream);
    await this.persistGeneratedPlan(dreamId, userId, draft);

    const savedDream = await DreamModel.findByIdWithPlanForUser(dreamId, userId);
    if (!savedDream) {
      throw new AppError("Мечта не найдена", 404, "DREAM_NOT_FOUND");
    }
    return savedDream;
  }

  async revise(dreamId: string, userId: string, instruction: string) {
    const dream = await DreamModel.findByIdWithPlanForUser(dreamId, userId);
    if (!dream) {
      throw new AppError("Мечта не найдена", 404, "DREAM_NOT_FOUND");
    }
    if (dream.stages.length === 0) {
      throw new AppError("У мечты ещё нет плана", 409, "PLAN_NOT_FOUND");
    }

    const currentStages = dream.stages as ExistingPlanStage[];
    const provider = this.providerFactory();
    const draft = await provider.revisePlan(dream, currentStages, instruction);
    await this.persistRevisedPlan(dreamId, userId, currentStages, draft);

    const savedDream = await DreamModel.findByIdWithPlanForUser(dreamId, userId);
    if (!savedDream) {
      throw new AppError("Мечта не найдена", 404, "DREAM_NOT_FOUND");
    }
    return savedDream;
  }

  private async persistGeneratedPlan(dreamId: string, userId: string, draft: PlanDraft) {
    await this.withTransaction(async (client) => {
      await this.lockDream(client, dreamId, userId);
      const currentStages = await this.loadStages(client, dreamId);
      if (currentStages.length > 0) {
        throw new AppError(
          "У мечты уже есть план; используйте корректировку",
          409,
          "PLAN_ALREADY_EXISTS",
        );
      }

      await this.insertStages(client, dreamId, draft, 1);
      await client.query(
        "UPDATE dreams SET progress = 0, updated_at = CURRENT_TIMESTAMP WHERE id = $1",
        [dreamId],
      );
    });
  }

  private async persistRevisedPlan(
    dreamId: string,
    userId: string,
    originalStages: ExistingPlanStage[],
    draft: PlanDraft,
  ) {
    await this.withTransaction(async (client) => {
      await this.lockDream(client, dreamId, userId);
      const currentStages = await this.loadStages(client, dreamId);
      if (this.planFingerprint(currentStages) !== this.planFingerprint(originalStages)) {
        throw new AppError(
          "План изменился во время корректировки; повторите запрос",
          409,
          "PLAN_CHANGED_DURING_REVISION",
        );
      }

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

      const retainedStages = await this.loadStages(client, dreamId);
      const nextOrder = retainedStages.reduce(
        (maxOrder, stage) => Math.max(maxOrder, stage.stage_order),
        0,
      );
      await this.insertStages(client, dreamId, draft, nextOrder + 1);
      await this.updateDreamProgress(client, dreamId);
    });
  }

  private async insertStages(
    client: PoolClient,
    dreamId: string,
    draft: PlanDraft,
    startingOrder: number,
  ) {
    for (const [stageIndex, stageDraft] of draft.stages.entries()) {
      const stageResult = await client.query<IPlanStage>(
        `INSERT INTO plan_stages (dream_id, title, stage_order)
         VALUES ($1, $2, $3)
         RETURNING *`,
        [dreamId, stageDraft.title, startingOrder + stageIndex],
      );
      const stage = stageResult.rows[0];
      for (const [taskIndex, taskDraft] of stageDraft.tasks.entries()) {
        await client.query<IPlanTask>(
          `INSERT INTO plan_tasks
             (stage_id, title, description, task_order, deadline, is_ai_generated)
           VALUES ($1, $2, $3, $4, $5, TRUE)`,
          [stage.id, taskDraft.title, taskDraft.description, taskIndex + 1, taskDraft.deadline],
        );
      }
    }
  }

  private async updateDreamProgress(client: PoolClient, dreamId: string) {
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

  private async lockDream(client: PoolClient, dreamId: string, userId: string) {
    const result = await client.query<{ id: string }>(
      "SELECT id FROM dreams WHERE id = $1 AND user_id = $2 FOR UPDATE",
      [dreamId, userId],
    );
    if (result.rows.length === 0) {
      throw new AppError("Мечта не найдена", 404, "DREAM_NOT_FOUND");
    }
  }

  private async loadStages(client: PoolClient, dreamId: string): Promise<ExistingPlanStage[]> {
    const stageResult = await client.query<StageRow>(
      `SELECT * FROM plan_stages
       WHERE dream_id = $1
       ORDER BY stage_order ASC`,
      [dreamId],
    );
    const stages = stageResult.rows.map((stage) => ({ ...stage, tasks: [] as IPlanTask[] }));
    if (stages.length === 0) return stages;

    const tasksResult = await client.query<IPlanTask>(
      `SELECT * FROM plan_tasks
       WHERE stage_id = ANY($1::uuid[])
       ORDER BY stage_id, task_order ASC`,
      [stages.map((stage) => stage.id)],
    );
    const stagesById = new Map(stages.map((stage) => [stage.id, stage]));
    for (const task of tasksResult.rows) {
      stagesById.get(task.stage_id)?.tasks.push(task);
    }
    return stages;
  }

  private planFingerprint(stages: ExistingPlanStage[]): string {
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
          deadline: task.deadline ? new Date(task.deadline).toISOString().slice(0, 10) : null,
          task_order: task.task_order,
          updated_at: new Date(task.updated_at).toISOString(),
        })),
      })),
    );
  }

  private async withTransaction<T>(operation: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.database.connect();
    let transactionStarted = false;
    try {
      await client.query("BEGIN");
      transactionStarted = true;
      const result = await operation(client);
      await client.query("COMMIT");
      transactionStarted = false;
      return result;
    } catch (error) {
      if (transactionStarted) {
        try {
          await client.query("ROLLBACK");
        } catch (rollbackError) {
          console.error("Не удалось откатить транзакцию AI-плана:", rollbackError);
        }
      }
      throw error;
    } finally {
      client.release();
    }
  }
}

export const planAiService = new PlanAiService();
