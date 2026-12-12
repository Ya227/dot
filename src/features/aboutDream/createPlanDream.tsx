import React from "react";

import { PlanFormModal } from "./PlanFormModal";
import { PlanDraftStage } from "../../services/dreamsApi";

interface CreatePlanDreamProps {
  dreamId: string;
  onClose: () => void;
}

const INITIAL_STAGES: PlanDraftStage[] = [
  { title: "Этап 1", tasks: [{ title: "", deadline: "", is_ai_generated: false }] },
];

export const CreatePlanDream: React.FC<CreatePlanDreamProps> = ({ dreamId, onClose }) => (
  <PlanFormModal
    title="Создать план"
    submitLabel="Создать план"
    dreamId={dreamId}
    initialStages={INITIAL_STAGES}
    onClose={onClose}
  />
);
