export interface Dream {
  id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  target_date: string | null;
  progress: number;
  dream_status: DreamStatus;
}

export type DreamBoardShape = "rectangle" | "circle" | "triangle" | "star" | "pentagon" | "none";

export interface DreamBoardItem {
  id: string;
  type: "photo" | "sticker" | "link";
  content: string;
  title?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color?: string;
  textColor?: string;
  shape?: DreamBoardShape;
}

export interface DreamBoard {
  items: DreamBoardItem[];
  isSaved: boolean;
}

export type DreamStatus = "not_started" | "active" | "completed";

export interface PlanTask {
  id: string;
  stage_id: string;
  title: string;
  description: string | null;
  is_completed: boolean;
  is_ai_generated: boolean;
  deadline: string | null;
  task_order: number;
  updated_at: string | null;
}

export interface PlanStage {
  id: string;
  dream_id: string;
  title: string;
  stage_order: number;
  status: string;
  progress: number;
  updated_at: string | null;
  tasks: PlanTask[];
}

export interface DreamDetails extends Dream {
  description: string | null;
  dream_status: DreamStatus;
  plan_status: string;
  stages: PlanStage[];
}

export interface CreateDreamInput {
  title: string;
  description: string;
  target_date: string;
  image_url: string | null;
}

export interface UpdateDreamInput {
  id: string;
  title: string;
  description: string;
  target_date: string;
  image_url: string | null;
  dream_status: DreamStatus;
}

export interface PlanDraftTask {
  id?: string;
  title: string;
  deadline: string;
  is_ai_generated: boolean;
  is_completed?: boolean;
}

export interface PlanDraftStage {
  id?: string;
  title: string;
  tasks: PlanDraftTask[];
}

export interface PlanRowVersion {
  id: string;
  updated_at: string | null;
}

export interface AiPlanDraftTask {
  title: string;
  description: string | null;
  deadline: string | null;
}

export interface AiPlanDraftStage {
  title: string;
  tasks: AiPlanDraftTask[];
}

export interface AiPlanProposal {
  proposalId: string;
  expiresAt: string;
  plan: {
    stages: AiPlanDraftStage[];
    habits?: string[];
  };
}

export interface ChatMessage {
  id: string;
  role: "assistant" | "user";
  text: string;
  plan?: AiPlanDraftStage[];
  habits?: string[];
  proposalId?: string;
  expiresAt?: string;
  confirmed?: boolean;
}
