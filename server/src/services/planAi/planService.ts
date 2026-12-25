import { Pool, PoolClient } from "pg";

import { checkAiAccess, claimAiAccess } from "./access";
import { getPlanGenerationProvider } from "./index";
import { parsePlanDraft } from "./planDraft";
import { ProposalStore } from "./proposalStore";
import { withTransaction } from "./transaction";
import { ExistingPlanStage, PlanDraft, PlanGenerationProvider } from "./types";
import { AppError } from "../../middleware/errorHandler";
import { DreamModel } from "../../models";
import pool from "../../models/database";
import { HabitModel } from "../../models/Habit";

type ProviderFactory = () => PlanGenerationProvider;

export class PlanAiService {
  private readonly proposals: ProposalStore;
  constructor(
    private readonly providerFactory: ProviderFactory = getPlanGenerationProvider,
    private readonly database: Pool = pool,
  ) {
    this.proposals = new ProposalStore(database);
  }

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
    const proposal = await this.proposals.createRevisionProposal(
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
      throw new AppError(
        "Такие привычки уже есть. Попросите другие варианты.",
        409,
        "HABITS_EXIST",
      );
    }
    const proposal = await this.proposals.createRevisionProposal(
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
      ? await this.proposals.loadRevisionProposalContext(dreamId, userId, proposalId)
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
      ? await this.proposals.updateRevisionProposal(
          dreamId,
          userId,
          proposalContext.proposalId,
          proposalContext.sourcePlanFingerprint,
          proposalContext.draft,
          draft,
        )
      : await this.proposals.createRevisionProposal(dreamId, userId, currentStages, draft);
    return { ...proposal, plan: draft };
  }

  async confirmRevision(
    dreamId: string,
    userId: string,
    proposalId: string,
    onConfirmed?: (client: PoolClient) => Promise<void>,
    expectedDraft?: PlanDraft,
  ) {
    return this.proposals.confirmRevision(dreamId, userId, proposalId, onConfirmed, expectedDraft);
  }
  async assertAiAccess(userId: string, dreamId: string) {
    await withTransaction(this.database, async (client) => {
      await checkAiAccess(client, userId, dreamId, false);
    });
  }

  async claimChatAccess(userId: string, dreamId: string) {
    await withTransaction(this.database, async (client) => {
      await claimAiAccess(client, userId, dreamId);
    });
  }
}

export const planAiService = new PlanAiService();
