import { getGigaChatConfig } from "./config";
import { GigaChatPlanProvider } from "./gigachatProvider";
import { PlanGenerationProvider } from "./types";

export const getPlanGenerationProvider = (): PlanGenerationProvider => {
  const config = getGigaChatConfig();
  return new GigaChatPlanProvider(config);
};
