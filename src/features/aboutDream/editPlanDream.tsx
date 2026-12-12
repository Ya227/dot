import React from "react";

import { PlanFormModal } from "./PlanFormModal";
import { PlanDraftStage, PlanStage } from "../../services/dreamsApi";

interface EditPlanDreamProps {
  dreamId: string;
  stages: PlanStage[];
  onClose: () => void;
}

export const EditPlanDream: React.FC<EditPlanDreamProps> = ({ dreamId, stages, onClose }) => {
  const initialStages: PlanDraftStage[] = stages.map((stage) => ({
    id: stage.id,
    title: stage.title,
    tasks: stage.tasks.map((task) => ({
      id: task.id,
      title: task.title,
      deadline: task.deadline?.slice(0, 10) ?? "",
      is_ai_generated: task.is_ai_generated,
    })),
  }));
  const baseline = stages.flatMap(({ id, updated_at, tasks }) => [
    { id, updated_at },
    ...tasks.map(({ id, updated_at }) => ({ id, updated_at })),
  ]);

  return (
    <PlanFormModal
      title="Изменить план"
      submitLabel="Сохранить план"
      dreamId={dreamId}
      initialStages={initialStages}
      baseline={baseline}
      onClose={onClose}
    />
  );
};
