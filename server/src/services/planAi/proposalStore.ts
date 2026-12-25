import { Pool, PoolClient } from "pg";

import { claimAiAccess } from "./access";
import { parsePlanDraft } from "./planDraft";
import { applyRevisedPlan, lockDream, loadStages, planFingerprint } from "./planRepository";
import { withTransaction } from "./transaction";
import { AppError } from "../../middleware/errorHandler";
import { DreamModel } from "../../models";
import { HabitModel } from "../../models/Habit";

import type { ExistingPlanStage, PlanDraft } from "./types";
const PLAN_PROPOSAL_TTL_MINUTES = 30;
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

export class ProposalStore {
  constructor(private readonly database: Pool) {}
  async confirmRevision(
    dreamId: string,
    userId: string,
    proposalId: string,
    onConfirmed?: (client: PoolClient) => Promise<void>,
    expectedDraft?: PlanDraft,
  ) {
    await withTransaction(this.database, async (client) => {
      await lockDream(client, dreamId, userId);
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

      const currentStages = await loadStages(client, dreamId);
      if (planFingerprint(currentStages) !== proposal.source_plan_fingerprint) {
        throw new AppError(
          "План изменился после подготовки предложения; запросите новую корректировку",
          409,
          "PLAN_CHANGED_DURING_REVISION",
        );
      }

      await claimAiAccess(client, userId, dreamId);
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
        await applyRevisedPlan(client, dreamId, draft);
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

  async createRevisionProposal(
    dreamId: string,
    userId: string,
    originalStages: ExistingPlanStage[],
    draft: PlanDraft,
  ) {
    return withTransaction(this.database, async (client) => {
      await lockDream(client, dreamId, userId);
      const currentStages = await loadStages(client, dreamId);
      if (planFingerprint(currentStages) !== planFingerprint(originalStages)) {
        throw new AppError(
          "План изменился во время корректировки; повторите запрос",
          409,
          "PLAN_CHANGED_DURING_REVISION",
        );
      }

      await claimAiAccess(client, userId, dreamId);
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
          planFingerprint(currentStages),
          PLAN_PROPOSAL_TTL_MINUTES,
        ],
      );
      const proposal = result.rows[0];
      return { proposalId: proposal.id, expiresAt: proposal.expires_at };
    });
  }

  async loadRevisionProposalContext(dreamId: string, userId: string, proposalId: string) {
    return withTransaction(this.database, async (client) => {
      await lockDream(client, dreamId, userId);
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

      const currentStages = await loadStages(client, dreamId);
      if (planFingerprint(currentStages) !== proposal.source_plan_fingerprint) {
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

  async updateRevisionProposal(
    dreamId: string,
    userId: string,
    proposalId: string,
    sourcePlanFingerprint: string,
    expectedDraft: PlanDraft,
    revisedDraft: PlanDraft,
  ) {
    return withTransaction(this.database, async (client) => {
      await lockDream(client, dreamId, userId);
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

      const currentStages = await loadStages(client, dreamId);
      if (
        proposal.source_plan_fingerprint !== sourcePlanFingerprint ||
        planFingerprint(currentStages) !== sourcePlanFingerprint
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

      await claimAiAccess(client, userId, dreamId);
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
}
