import { refreshHabitsAfterChange, invalidatePlan } from "./cache";

import type { DreamBuilder } from "./core";
import type { AiPlanProposal, DreamDetails, PlanDraftStage, PlanRowVersion } from "./types";

export const planEndpoints = (builder: DreamBuilder) => ({
  generateAiPlan: builder.mutation<AiPlanProposal, string>({
    query: (dreamId) => ({
      url: `dreams/${dreamId}/plan/generate`,
      method: "POST",
    }),
  }),
  reviseAiPlan: builder.mutation<
    AiPlanProposal,
    { dreamId: string; instruction: string; proposalId?: string }
  >({
    query: ({ dreamId, instruction, proposalId }) => ({
      url: `dreams/${dreamId}/plan/revise`,
      method: "POST",
      body: { instruction, ...(proposalId ? { proposalId } : {}) },
    }),
  }),
  confirmAiPlan: builder.mutation<DreamDetails, { dreamId: string; proposalId: string }>({
    onQueryStarted: refreshHabitsAfterChange,
    query: ({ dreamId, proposalId }) => ({
      url: `dreams/${dreamId}/plan/proposals/${proposalId}/confirm`,
      method: "POST",
    }),
    invalidatesTags: (_result, _error, { dreamId }) => [
      { type: "Dream", id: dreamId },
      { type: "Plan", id: dreamId },
    ],
  }),
  saveManualPlan: builder.mutation<
    void,
    { dreamId: string; stages: PlanDraftStage[]; baseline: PlanRowVersion[] }
  >({
    query: ({ dreamId, stages, baseline }) => ({
      url: `dreams/${dreamId}/plan`,
      method: "PUT",
      body: { stages, baseline },
    }),
    invalidatesTags: invalidatePlan,
  }),
});
