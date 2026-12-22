import { randomUUID } from "crypto";

import { GigaChatConfig } from "./config";
import { parsePlanDraft, planDraftSchema } from "./planDraft";
import { PLAN_GENERATION_SYSTEM_PROMPT, PLAN_REVISION_SYSTEM_PROMPT } from "./prompts";
import { ExistingPlanStage, PlanDreamContext, PlanDraft, PlanGenerationProvider } from "./types";
import { AppError } from "../../middleware/errorHandler";

const AUTH_URL = "https://ngw.devices.sberbank.ru:9443/api/v2/oauth";
const COMPLETIONS_URL = "https://api.giga.chat/v1/chat/completions";
const REQUEST_TIMEOUT_MS = 45_000;
const TOKEN_REFRESH_MARGIN_MS = 60_000;
const MAX_RESPONSE_TOKENS = 2048;

interface CachedToken {
  value: string;
  expiresAt: number;
}

type FetchFunction = typeof fetch;

const dreamSummary = (dream: PlanDreamContext) => ({
  title: dream.title,
  description: dream.description,
  target_date: dream.target_date,
});

export class GigaChatPlanProvider implements PlanGenerationProvider {
  private cachedToken?: CachedToken;
  private tokenRequest?: Promise<string>;

  constructor(
    private readonly config: GigaChatConfig,
    private readonly fetchFunction: FetchFunction = fetch,
  ) {}

  async generatePlan(dream: PlanDreamContext, instruction?: string): Promise<PlanDraft> {
    const context = {
      today: new Date().toISOString().slice(0, 10),
      dream: dreamSummary(dream),
      ...(instruction ? { user_instruction: instruction } : {}),
    };
    const userMessage = [
      `Составь план именно для этой мечты: ${JSON.stringify(dream.title)}.`,
      "Не заменяй её другой целью. Данные:",
      ...(instruction ? ["Учти пожелания пользователя к плану из поля user_instruction."] : []),
      JSON.stringify(context),
    ].join("\n");

    return this.complete(PLAN_GENERATION_SYSTEM_PROMPT, userMessage);
  }

  async revisePlan(
    dream: PlanDreamContext,
    currentStages: ExistingPlanStage[],
    instruction: string,
    currentDraft?: PlanDraft,
  ): Promise<PlanDraft> {
    const completedStages = currentStages
      .map((stage) => ({
        title: stage.title,
        tasks: stage.tasks
          .filter((task) => task.is_completed)
          .map((task) => ({
            title: task.title,
            description: task.description,
            deadline: task.deadline,
          })),
      }))
      .filter((stage) => stage.tasks.length > 0);
    const unfinishedStages = currentDraft
      ? currentDraft.stages.map((stage) => ({
          title: stage.title,
          tasks: stage.tasks.map((task) => ({
            title: task.title,
            description: task.description,
            deadline: task.deadline,
          })),
        }))
      : currentStages
          .map((stage) => ({
            title: stage.title,
            tasks: stage.tasks
              .filter((task) => !task.is_completed)
              .map((task) => ({
                title: task.title,
                description: task.description,
                deadline: task.deadline,
              })),
          }))
          .filter((stage) => stage.tasks.length > 0);

    const context = {
      today: new Date().toISOString().slice(0, 10),
      dream: dreamSummary(dream),
      completed_tasks_to_preserve: completedStages,
      current_unfinished_plan: unfinishedStages,
      user_instruction: instruction,
    };
    const userMessage = [
      `Скорректируй незавершённую часть плана именно для этой мечты: ${JSON.stringify(dream.title)}.`,
      "Не заменяй её другой целью. Просьба пользователя и контекст в JSON:",
      JSON.stringify(context),
    ].join("\n");

    return this.complete(PLAN_REVISION_SYSTEM_PROMPT, userMessage);
  }

  private async complete(systemPrompt: string, userMessage: string): Promise<PlanDraft> {
    const body = {
      model: this.config.model,
      max_tokens: MAX_RESPONSE_TOKENS,
      messages: [
        {
          role: "system",
          content: systemPrompt,
        },
        { role: "user", content: userMessage },
      ],
      response_format: {
        type: "json_schema",
        schema: planDraftSchema,
        strict: true,
      },
    };

    const responseBody = await this.requestCompletion(body);
    if (!isRecord(responseBody) || !Array.isArray(responseBody.choices)) {
      throw new AppError("GigaChat вернул ответ неверного формата", 502, "AI_INVALID_RESPONSE");
    }

    const firstChoice = responseBody.choices[0];
    if (!isRecord(firstChoice) || !isRecord(firstChoice.message)) {
      throw new AppError("GigaChat вернул ответ неверного формата", 502, "AI_INVALID_RESPONSE");
    }
    if (firstChoice.finish_reason === "length") {
      throw new AppError("GigaChat обрезал ответ по лимиту токенов", 502, "AI_RESPONSE_TRUNCATED");
    }

    let parsed: unknown;
    try {
      if (typeof firstChoice.message.content !== "string") {
        throw new Error("Missing content");
      }
      parsed = JSON.parse(firstChoice.message.content);
    } catch {
      throw new AppError("GigaChat вернул некорректный JSON", 502, "AI_INVALID_RESPONSE");
    }

    return parsePlanDraft(parsed);
  }

  private async requestCompletion(body: Record<string, unknown>): Promise<unknown> {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const token = await this.getAccessToken();
      const response = await this.fetchWithTimeout(COMPLETIONS_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(body),
      });

      if (response.status === 401 && attempt === 0) {
        this.cachedToken = undefined;
        continue;
      }
      if (response.status === 401 || response.status === 403) {
        throw new AppError("GigaChat отклонил авторизацию", 502, "AI_PROVIDER_AUTH_FAILED");
      }
      if (response.status === 429) {
        throw new AppError("Превышен лимит запросов GigaChat", 503, "AI_PROVIDER_RATE_LIMITED");
      }
      if (response.status >= 500) {
        throw new AppError("GigaChat временно недоступен", 503, "AI_PROVIDER_UNAVAILABLE");
      }
      if (!response.ok) {
        throw new AppError("GigaChat отклонил запрос", 502, "AI_PROVIDER_REQUEST_FAILED");
      }

      return this.readJson(response);
    }

    throw new AppError("GigaChat временно недоступен", 503, "AI_PROVIDER_UNAVAILABLE");
  }

  private async getAccessToken(): Promise<string> {
    if (this.cachedToken && this.cachedToken.expiresAt - TOKEN_REFRESH_MARGIN_MS > Date.now()) {
      return this.cachedToken.value;
    }
    if (!this.tokenRequest) {
      this.tokenRequest = this.requestAccessToken().finally(() => {
        this.tokenRequest = undefined;
      });
    }
    return this.tokenRequest;
  }

  private async requestAccessToken(): Promise<string> {
    const response = await this.fetchWithTimeout(AUTH_URL, {
      method: "POST",
      headers: {
        Authorization: `Basic ${this.config.authKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
        RqUID: randomUUID(),
      },
      body: new URLSearchParams({ scope: this.config.scope }).toString(),
    });

    if (response.status === 401 || response.status === 403) {
      throw new AppError("GigaChat отклонил ключ авторизации", 502, "AI_PROVIDER_AUTH_FAILED");
    }
    if (response.status === 429) {
      throw new AppError("Превышен лимит авторизации GigaChat", 503, "AI_PROVIDER_RATE_LIMITED");
    }
    if (!response.ok) {
      throw new AppError("Не удалось получить токен GigaChat", 503, "AI_PROVIDER_UNAVAILABLE");
    }

    const tokenBody = await this.readJson(response);
    if (
      !isRecord(tokenBody) ||
      typeof tokenBody.access_token !== "string" ||
      typeof tokenBody.expires_at !== "number"
    ) {
      throw new AppError("GigaChat вернул токен неверного формата", 502, "AI_INVALID_RESPONSE");
    }

    this.cachedToken = {
      value: tokenBody.access_token,
      expiresAt:
        tokenBody.expires_at > 1_000_000_000_000
          ? tokenBody.expires_at
          : tokenBody.expires_at * 1000,
    };
    return this.cachedToken.value;
  }

  private async fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      return await this.fetchFunction(url, { ...init, signal: controller.signal });
    } catch {
      throw new AppError(
        "GigaChat временно недоступен или не ответил вовремя",
        503,
        "AI_PROVIDER_UNAVAILABLE",
      );
    } finally {
      clearTimeout(timeout);
    }
  }

  private async readJson(response: Response): Promise<unknown> {
    try {
      return await response.json();
    } catch {
      throw new AppError("GigaChat вернул некорректный ответ", 502, "AI_INVALID_RESPONSE");
    }
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
