import { AppError } from "../../middleware/errorHandler";

export interface GigaChatConfig {
  authKey: string;
  scope: string;
  model: string;
}

export const getGigaChatConfig = (): GigaChatConfig => {
  const provider = process.env.AI_PROVIDER?.trim();
  if (!provider) {
    throw new AppError("AI-провайдер не настроен", 503, "AI_PROVIDER_NOT_CONFIGURED");
  }
  if (provider !== "gigachat") {
    throw new AppError("Указан неподдерживаемый AI-провайдер", 503, "AI_PROVIDER_UNSUPPORTED");
  }

  const authKey = process.env.GIGACHAT_AUTH_KEY?.trim();
  if (!authKey) {
    throw new AppError("Не настроен ключ авторизации GigaChat", 503, "AI_PROVIDER_NOT_CONFIGURED");
  }

  return {
    authKey,
    scope: process.env.GIGACHAT_SCOPE?.trim() || "GIGACHAT_API_PERS",
    model: process.env.GIGACHAT_MODEL?.trim() || "GigaChat-3-Ultra",
  };
};
