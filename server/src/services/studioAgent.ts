import { randomUUID } from "crypto";

import { createDreamAgentGraph } from "./dreamAgent";
import { getGigaChatConfig } from "./planAi/config";
import { GigaChatPlanProvider } from "./planAi/gigachatProvider";

const dream = {
  id: "studio-demo",
  title: "Научиться рисовать",
  description: "Учебная мечта для демонстрации агента. Освоить рисунок карандашом.",
  target_date: null,
  progress: 0,
  stages: [],
};

const provider = new GigaChatPlanProvider(getGigaChatConfig());

// Studio использует тот же граф, но черновик здесь существует только в демонстрационном запуске.
export const studioGraph = createDreamAgentGraph(
  { dream, userId: "studio-demo", history: [], instruction: "" },
  provider,
  async (instruction) => ({
    proposalId: randomUUID(),
    expiresAt: new Date(Date.now() + 30 * 60 * 1000),
    plan: await provider.generatePlan(dream, instruction),
  }),
);
