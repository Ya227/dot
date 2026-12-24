import { Pool, PoolClient } from "pg";

import { getPlanGenerationProvider } from "./index";
import { parsePlanDraft } from "./planDraft";
import { ExistingPlanStage, PlanDraft, PlanGenerationProvider } from "./types";
import { AppError } from "../../middleware/errorHandler";
import { DreamModel, IPlanStage, IPlanTask, PlanStageModel, PlanTaskModel } from "../../models";
import pool from "../../models/database";
import { HabitModel } from "../../models/Habit";

type ProviderFactory = () => PlanGenerationProvider;
const PLAN_PROPOSAL_TTL_MINUTES = 30;
const PRO_SUBSCRIPTION_STATUS = "pro";
const AI_FREE_DREAM_LIMIT_REACHED = "AI_FREE_DREAM_LIMIT_REACHED";
const AI_FREE_DREAM_LIMIT_MESSAGE =
  "Бесплатный доступ к ИИ уже использован для другой мечты. Оформите Pro, чтобы продолжить.";

interface StageRow extends IPlanStage {
  tasks?: IPlanTask[];
}

interface AiAccessRow {
  subscription_status: string;
  free_ai_dream_id: string | null;
}

interface PlanRevisionProposalRow {
  id: string;
  draft: unknown;
  source_plan_fingerprint: string;
  expires_at: Date | string;
  consumed_at: Date | string | null;
}

const serializePlanDraft = (draft: PlanDraft) =>
  JSON.stringify({
    habits: draft.habits,
    stages: draft.stages.map((stage) => ({
      title: stage.title,
      tasks: stage.tasks.map((task) => ({
        title: task.title,
        description: task.description ?? "",
        deadline: task.deadline ?? "",
      })),
    })),
  });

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

export class PlanAiService {
  constructor(
    private readonly providerFactory: ProviderFactory = getPlanGenerationProvider,
    private readonly database: Pool = pool,
  ) {}

  async generate(dreamId: string, userId: string, instruction?: string) {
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
    await this.assertAiAccess(userId, dreamId);
    const draft = parsePlanDraft(await provider.generatePlan(dream, instruction));
    const proposal = await this.createRevisionProposal(
      dreamId,
      userId,
      dream.stages as ExistingPlanStage[],
      draft,
    );
    return { ...proposal, plan: draft };
  }

  async suggestHabits(dreamId: string, userId: string, instruction: string) {
    const dream = await DreamModel.findByIdWithPlanForUser(dreamId, userId);
    if (!dream) throw new AppError("Мечта не найдена", 404, "DREAM_NOT_FOUND");
    await this.assertAiAccess(userId, dreamId);
    const existing = await HabitModel.findByDreamId(dreamId);
    const titles = existing.map((habit) => habit.title);
    const habits = await this.providerFactory().generateHabits(dream, instruction, titles);
    const draft = parsePlanDraft({ stages: [], habits }, true);
    const known = new Set(titles.map((title) => title.trim().toLowerCase()));
    draft.habits = draft.habits?.filter((title) => !known.has(title.toLowerCase()));
    if (!draft.habits?.length) {
      throw new AppError("Такие привычки уже есть. Попросите другие варианты.", 409, "HABITS_EXIST");
    }
    const proposal = await this.createRevisionProposal(
      dreamId,
      userId,
      dream.stages as ExistingPlanStage[],
      draft,
    );
    return { ...proposal, plan: draft };
  }

  async revise(dreamId: string, userId: string, instruction: string, proposalId?: string) {
    const dream = await DreamModel.findByIdWithPlanForUser(dreamId, userId);
    if (!dream) {
      throw new AppError("Мечта не найдена", 404, "DREAM_NOT_FOUND");
    }
    const provider = this.providerFactory();
    await this.assertAiAccess(userId, dreamId);
    let currentStages = dream.stages as ExistingPlanStage[];
    const proposalContext = proposalId
      ? await this.loadRevisionProposalContext(dreamId, userId, proposalId)
      : undefined;
    if (proposalContext) {
      currentStages = proposalContext.currentStages;
    } else if (currentStages.length === 0) {
      throw new AppError("У мечты ещё нет плана", 409, "PLAN_NOT_FOUND");
    }

    const draft = parsePlanDraft(
      await provider.revisePlan(dream, currentStages, instruction, proposalContext?.draft),
    );
    if (currentStages.length > 0) {
      delete draft.habits;
    } else if (!draft.habits && proposalContext?.draft.habits) {
      draft.habits = proposalContext.draft.habits;
    }
    const proposal = proposalContext
      ? await this.updateRevisionProposal(
          dreamId,
          userId,
          proposalContext.proposalId,
          proposalContext.sourcePlanFingerprint,
          proposalContext.draft,
          draft,
        )
      : await this.createRevisionProposal(dreamId, userId, currentStages, draft);
    return { ...proposal, plan: draft };
  }

  async confirmRevision(
    dreamId: string,
    userId: string,
    proposalId: string,
    onConfirmed?: (client: PoolClient) => Promise<void>,
    expectedDraft?: PlanDraft,
  ) {
    await this.withTransaction(async (client) => {
      await this.lockDream(client, dreamId, userId);
      const proposalResult = await client.query<PlanRevisionProposalRow>(
        `SELECT id, draft, source_plan_fingerprint, expires_at, consumed_at
         FROM plan_ai_proposals
         WHERE id = $1 AND dream_id = $2 AND user_id = $3
         FOR UPDATE`,
        [proposalId, dreamId, userId],
      );
      const proposal = proposalResult.rows[0];
      if (!proposal) {
        throw new AppError("Предложение плана не найдено", 404, "PLAN_PROPOSAL_NOT_FOUND");
      }
      this.assertProposalPending(proposal);

      const currentStages = await this.loadStages(client, dreamId);
      if (this.planFingerprint(currentStages) !== proposal.source_plan_fingerprint) {
        throw new AppError(
          "План изменился после подготовки предложения; запросите новую корректировку",
          409,
          "PLAN_CHANGED_DURING_REVISION",
        );
      }

      await this.claimAiAccess(client, userId, dreamId);
      const draft = parsePlanDraft(proposal.draft, true);
      if (expectedDraft && serializePlanDraft(draft) !== serializePlanDraft(expectedDraft)) {
        throw new AppError(
          "Предложение уже изменено; обновите чат",
          409,
          "PLAN_PROPOSAL_CHANGED_DURING_REVISION",
        );
      }
      const consumedResult = await client.query(
        `UPDATE plan_ai_proposals
         SET consumed_at = CURRENT_TIMESTAMP
         WHERE id = $1 AND consumed_at IS NULL AND expires_at > clock_timestamp()
         RETURNING id`,
        [proposalId],
      );
      if (consumedResult.rowCount !== 1) {
        throw new AppError("Срок предложения плана истёк", 410, "PLAN_PROPOSAL_EXPIRED");
      }
      if (draft.stages.length > 0) {
        await this.applyRevisedPlan(client, dreamId, draft);
      }
      if ((draft.stages.length === 0 || currentStages.length === 0) && draft.habits?.length) {
        await HabitModel.insertPlanHabits(client, userId, dreamId, draft.habits);
      }
      if (onConfirmed) await onConfirmed(client);
    });

    const savedDream = await DreamModel.findByIdWithPlanForUser(dreamId, userId);
    if (!savedDream) {
      throw new AppError("Мечта не найдена", 404, "DREAM_NOT_FOUND");
    }
    return savedDream;
  }

  private async createRevisionProposal(
    dreamId: string,
    userId: string,
    originalStages: ExistingPlanStage[],
    draft: PlanDraft,
  ) {
    return this.withTransaction(async (client) => {
      await this.lockDream(client, dreamId, userId);
      const currentStages = await this.loadStages(client, dreamId);
      if (this.planFingerprint(currentStages) !== this.planFingerprint(originalStages)) {
        throw new AppError(
          "План изменился во время корректировки; повторите запрос",
          409,
          "PLAN_CHANGED_DURING_REVISION",
        );
      }

      await this.claimAiAccess(client, userId, dreamId);
      await client.query("DELETE FROM plan_ai_proposals WHERE expires_at <= CURRENT_TIMESTAMP");
      const result = await client.query<{ id: string; expires_at: Date | string }>(
        `INSERT INTO plan_ai_proposals
           (dream_id, user_id, draft, source_plan_fingerprint, expires_at)
         VALUES ($1, $2, $3::jsonb, $4, CURRENT_TIMESTAMP + ($5 * INTERVAL '1 minute'))
         RETURNING id, expires_at`,
        [
          dreamId,
          userId,
          serializePlanDraft(draft),
          this.planFingerprint(currentStages),
          PLAN_PROPOSAL_TTL_MINUTES,
        ],
      );
      const proposal = result.rows[0];
      return { proposalId: proposal.id, expiresAt: proposal.expires_at };
    });
  }

  private async loadRevisionProposalContext(dreamId: string, userId: string, proposalId: string) {
    return this.withTransaction(async (client) => {
      await this.lockDream(client, dreamId, userId);
      const result = await client.query<PlanRevisionProposalRow>(
        `SELECT id, draft, source_plan_fingerprint, expires_at, consumed_at
         FROM plan_ai_proposals
         WHERE id = $1 AND dream_id = $2 AND user_id = $3
         FOR UPDATE`,
        [proposalId, dreamId, userId],
      );
      const proposal = result.rows[0];
      if (!proposal) {
        throw new AppError("Предложение плана не найдено", 404, "PLAN_PROPOSAL_NOT_FOUND");
      }
      this.assertProposalPending(proposal);

      const currentStages = await this.loadStages(client, dreamId);
      if (this.planFingerprint(currentStages) !== proposal.source_plan_fingerprint) {
        throw new AppError(
          "План изменился после подготовки предложения; запросите новую корректировку",
          409,
          "PLAN_CHANGED_DURING_REVISION",
        );
      }

      return {
        proposalId: proposal.id,
        currentStages,
        draft: parsePlanDraft(proposal.draft),
        sourcePlanFingerprint: proposal.source_plan_fingerprint,
      };
    });
  }

  private async updateRevisionProposal(
    dreamId: string,
    userId: string,
    proposalId: string,
    sourcePlanFingerprint: string,
    expectedDraft: PlanDraft,
    revisedDraft: PlanDraft,
  ) {
    return this.withTransaction(async (client) => {
      await this.lockDream(client, dreamId, userId);
      const result = await client.query<PlanRevisionProposalRow>(
        `SELECT id, draft, source_plan_fingerprint, expires_at, consumed_at
         FROM plan_ai_proposals
         WHERE id = $1 AND dream_id = $2 AND user_id = $3
         FOR UPDATE`,
        [proposalId, dreamId, userId],
      );
      const proposal = result.rows[0];
      if (!proposal) {
        throw new AppError("Предложение плана не найдено", 404, "PLAN_PROPOSAL_NOT_FOUND");
      }
      this.assertProposalPending(proposal);

      const currentStages = await this.loadStages(client, dreamId);
      if (
        proposal.source_plan_fingerprint !== sourcePlanFingerprint ||
        this.planFingerprint(currentStages) !== sourcePlanFingerprint
      ) {
        throw new AppError(
          "План изменился после подготовки предложения; запросите новую корректировку",
          409,
          "PLAN_CHANGED_DURING_REVISION",
        );
      }
      if (
        serializePlanDraft(parsePlanDraft(proposal.draft)) !== serializePlanDraft(expectedDraft)
      ) {
        throw new AppError(
          "Предложение уже изменено; повторите корректировку",
          409,
          "PLAN_PROPOSAL_CHANGED_DURING_REVISION",
        );
      }

      await this.claimAiAccess(client, userId, dreamId);
      const updated = await client.query<{ id: string; expires_at: Date | string }>(
        `UPDATE plan_ai_proposals
         SET draft = $4::jsonb,
             expires_at = CURRENT_TIMESTAMP + ($5 * INTERVAL '1 minute')
         WHERE id = $1 AND dream_id = $2 AND user_id = $3
           AND consumed_at IS NULL AND expires_at > clock_timestamp()
         RETURNING id, expires_at`,
        [proposalId, dreamId, userId, serializePlanDraft(revisedDraft), PLAN_PROPOSAL_TTL_MINUTES],
      );
      const updatedProposal = updated.rows[0];
      if (!updatedProposal) {
        throw new AppError("Срок предложения плана истёк", 410, "PLAN_PROPOSAL_EXPIRED");
      }
      return { proposalId: updatedProposal.id, expiresAt: updatedProposal.expires_at };
    });
  }

  private assertProposalPending(proposal: PlanRevisionProposalRow) {
    if (proposal.consumed_at) {
      throw new AppError("Предложение плана уже подтверждено", 409, "PLAN_PROPOSAL_ALREADY_USED");
    }

    const expiresAt = new Date(proposal.expires_at).getTime();
    if (Number.isNaN(expiresAt)) {
      throw new AppError("Срок предложения плана повреждён", 500, "PLAN_PROPOSAL_INVALID");
    }
    if (expiresAt <= Date.now()) {
      throw new AppError("Срок предложения плана истёк", 410, "PLAN_PROPOSAL_EXPIRED");
    }
  }

  async assertAiAccess(userId: string, dreamId: string) {
    await this.withTransaction(async (client) => {
      await this.checkAiAccess(client, userId, dreamId, false);
    });
  }

  async claimChatAccess(userId: string, dreamId: string) {
    await this.withTransaction(async (client) => {
      await this.claimAiAccess(client, userId, dreamId);
    });
  }

  private async claimAiAccess(client: PoolClient, userId: string, dreamId: string) {
    await this.checkAiAccess(client, userId, dreamId, true);
  }

  private async checkAiAccess(
    client: PoolClient,
    userId: string,
    dreamId: string,
    claimFreeDream: boolean,
  ) {
    const result = await client.query<AiAccessRow>(
      `SELECT subscription_status, free_ai_dream_id
       FROM users
       WHERE id = $1
       FOR UPDATE`,
      [userId],
    );
    const access = result.rows[0];
    if (!access) {
      throw new AppError("Пользователь не найден", 404, "USER_NOT_FOUND");
    }
    if (access.subscription_status === PRO_SUBSCRIPTION_STATUS) {
      return;
    }
    if (access.free_ai_dream_id && access.free_ai_dream_id !== dreamId) {
      throw new AppError(AI_FREE_DREAM_LIMIT_MESSAGE, 403, AI_FREE_DREAM_LIMIT_REACHED);
    }
    if (claimFreeDream && !access.free_ai_dream_id) {
      await client.query(
        `UPDATE users
         SET free_ai_dream_id = $1, updated_at = CURRENT_TIMESTAMP
         WHERE id = $2`,
        [dreamId, userId],
      );
    }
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

      await this.applyRevisedPlan(client, dreamId, draft);
    });
  }

  private async applyRevisedPlan(client: PoolClient, dreamId: string, draft: PlanDraft) {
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
  }

  private async insertStages(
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
          deadline: normalizePlanDate(task.deadline),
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
