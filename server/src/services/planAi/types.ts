import { IDream } from "../../models/Dream";
import { IPlanTask } from "../../models/PlanTask";

export interface PlanDraftTask {
  title: string;
  description: string | null;
  deadline: string | null;
}

export interface PlanDraftStage {
  title: string;
  tasks: PlanDraftTask[];
}

export interface PlanDraft {
  stages: PlanDraftStage[];
  habits?: string[];
}

export type PlanDreamContext = Pick<IDream, "id" | "title" | "description" | "target_date">;

export interface ExistingPlanStage {
  id: string;
  dream_id: string;
  title: string;
  stage_order: number;
  status: string;
  progress: number;
  created_at: Date;
  updated_at: Date;
  tasks: IPlanTask[];
}

export interface PlanGenerationProvider {
  generateHabits(dream: PlanDreamContext, instruction: string, existing: string[]): Promise<string[]>;
  generatePlan(dream: PlanDreamContext, instruction?: string): Promise<PlanDraft>;
  revisePlan(
    dream: PlanDreamContext,
    currentStages: ExistingPlanStage[],
    instruction: string,
    currentDraft?: PlanDraft,
  ): Promise<PlanDraft>;
}
