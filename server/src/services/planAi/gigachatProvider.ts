import { randomUUID } from "crypto";
import { existsSync, readFileSync } from "fs";
import { resolve } from "path";
import { getCACertificates, rootCertificates } from "tls";

import { Agent, fetch as undiciFetch } from "undici";

import { GigaChatConfig } from "./config";
import { habitsOnlySchema, parsePlanDraft, planDraftSchema, planWithHabitsSchema } from "./planDraft";
import { PLAN_GENERATION_SYSTEM_PROMPT, PLAN_REVISION_SYSTEM_PROMPT } from "./prompts";
import { ExistingPlanStage, PlanDreamContext, PlanDraft, PlanGenerationProvider } from "./types";
import { AppError } from "../../middleware/errorHandler";

const AUTH_URL = "https://ngw.devices.sberbank.ru:9443/api/v2/oauth";
const COMPLETIONS_URL = "https://api.giga.chat/v1/chat/completions";
const REQUEST_TIMEOUT_MS = 45_000;
const PLAN_REQUEST_TIMEOUT_MS = 90_000;
const TOKEN_REFRESH_MARGIN_MS = 60_000;
const CHAT_RESPONSE_TOKENS = 4096;
const PLAN_RESPONSE_TOKENS = 8192;

interface CachedToken {
  value: string;
  expiresAt: number;
}

interface GigaChatRequest {
  method: string;
  headers: Record<string, string>;
  body: string;
  signal?: AbortSignal;
}

type GigaChatResponse = Pick<Response, "status" | "ok" | "json">;
type FetchFunction = (url: string, init: GigaChatRequest) => Promise<GigaChatResponse>;

let gigaChatDispatcher: Agent | undefined;

function createGigaChatFetch(): FetchFunction {
  const configuredPath = process.env.GIGACHAT_CA_FILE?.trim();
  const certificatePath =
    configuredPath || resolve(__dirname, "../../../certs/russian_trusted_chain.pem");
  if (!existsSync(certificatePath)) {
    if (configuredPath)
      throw new AppError("Не найден указанный сертификат GigaChat", 503, "AI_PROVIDER_TLS_CONFIG");
    return fetch;
  }
  if (!gigaChatDispatcher) {
    const defaults =
      typeof getCACertificates === "function" ? getCACertificates("default") : rootCertificates;
    gigaChatDispatcher = new Agent({
      connect: { ca: [...defaults, readFileSync(certificatePath, "utf8")] },
    });
  }
  return (input, init) => undiciFetch(input, { ...init, dispatcher: gigaChatDispatcher });
}

const CERTIFICATE_ERRORS = new Set([
  "SELF_SIGNED_CERT_IN_CHAIN",
  "DEPTH_ZERO_SELF_SIGNED_CERT",
  "UNABLE_TO_GET_ISSUER_CERT_LOCALLY",
  "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
  "CERT_HAS_EXPIRED",
  "CERT_NOT_YET_VALID",
  "ERR_TLS_CERT_ALTNAME_INVALID",
]);

export interface GigaChatFunction {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface GigaChatMessage {
  role: "system" | "user" | "assistant" | "function";
  content: string;
  name?: string;
  functions_state_id?: string;
  function_call?: { name: string; arguments: Record<string, unknown> };
}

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
    private readonly fetchFunction: FetchFunction = createGigaChatFetch(),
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

    return this.complete(PLAN_GENERATION_SYSTEM_PROMPT, userMessage, planWithHabitsSchema);
  }

  async generateHabits(dream: PlanDreamContext, instruction: string, existing: string[]) {
    const draft = await this.complete(
      "Предложи от 1 до 3 новых ежедневных привычек для мечты. Каждая привычка — короткое, конкретное действие, которое можно отметить выполненным за день. Учитывай пожелания пользователя. Исключи повторы уже существующих привычек. Верни только JSON с массивом строк habits. Не создавай этапы или задачи.",
      JSON.stringify({ dream: dreamSummary(dream), instruction, existing }),
      habitsOnlySchema,
    );
    return draft.habits!;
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
      draft_habits: currentDraft?.habits,
      current_unfinished_plan: unfinishedStages,
      user_instruction: instruction,
    };
    const userMessage = [
      `Скорректируй незавершённую часть плана именно для этой мечты: ${JSON.stringify(dream.title)}.`,
      "Не заменяй её другой целью. Просьба пользователя и контекст в JSON:",
      JSON.stringify(context),
    ].join("\n");

    return this.complete(
      PLAN_REVISION_SYSTEM_PROMPT,
      userMessage,
      currentDraft?.habits ? planWithHabitsSchema : planDraftSchema,
    );
  }

  async chat(
    messages: GigaChatMessage[],
    functions: GigaChatFunction[],
    allowFunctions = true,
  ): Promise<GigaChatMessage> {
    const message = await this.getCompleteMessage(
      {
        model: this.config.model,
        messages,
        functions,
        function_call: allowFunctions ? "auto" : "none",
      },
      CHAT_RESPONSE_TOKENS,
    );
    if (message.function_call !== undefined && message.function_call !== null) {
      if (
        !isRecord(message.function_call) ||
        typeof message.function_call.name !== "string" ||
        !isRecord(message.function_call.arguments) ||
        typeof message.functions_state_id !== "string"
      ) {
        throw new AppError(
          "GigaChat вернул некорректный вызов инструмента",
          502,
          "AI_INVALID_RESPONSE",
        );
      }
      return {
        role: "assistant",
        content: typeof message.content === "string" ? message.content : "",
        functions_state_id: message.functions_state_id,
        function_call: {
          name: message.function_call.name,
          arguments: message.function_call.arguments,
        },
      };
    }
    if (typeof message.content !== "string" || !message.content.trim()) {
      throw new AppError("GigaChat вернул пустой ответ", 502, "AI_INVALID_RESPONSE");
    }
    return { role: "assistant", content: message.content.trim() };
  }

  private async complete(
    systemPrompt: string,
    userMessage: string,
    schema: typeof planDraftSchema | typeof planWithHabitsSchema | typeof habitsOnlySchema,
  ): Promise<PlanDraft> {
    const body = {
      model: this.config.model,
      messages: [
        {
          role: "system",
          content: systemPrompt,
        },
        { role: "user", content: userMessage },
      ],
      response_format: {
        type: "json_schema",
        schema,
        strict: true,
      },
    };

    const message = await this.getCompleteMessage(
      body,
      PLAN_RESPONSE_TOKENS,
      PLAN_REQUEST_TIMEOUT_MS,
    );

    let parsed: unknown;
    try {
      if (typeof message.content !== "string") {
        throw new Error("Missing content");
      }
      parsed = JSON.parse(message.content);
    } catch {
      throw new AppError("GigaChat вернул некорректный JSON", 502, "AI_INVALID_RESPONSE");
    }

    if (schema === habitsOnlySchema) {
      if (!isRecord(parsed) || !Array.isArray(parsed.habits)) {
        throw new AppError("ИИ не вернул привычки", 502, "AI_INVALID_RESPONSE");
      }
      return parsePlanDraft({ stages: [], habits: parsed.habits }, true);
    }
    return parsePlanDraft(parsed);
  }

  private async getCompleteMessage(
    body: Record<string, unknown>,
    maxTokens: number,
    timeoutMs = REQUEST_TIMEOUT_MS,
  ): Promise<Record<string, unknown>> {
    for (const limit of [maxTokens, maxTokens * 2]) {
      const response = await this.requestCompletion({ ...body, max_tokens: limit }, timeoutMs);
      const choice =
        isRecord(response) && Array.isArray(response.choices) ? response.choices[0] : null;
      if (!isRecord(choice) || !isRecord(choice.message)) {
        throw new AppError("GigaChat вернул ответ неверного формата", 502, "AI_INVALID_RESPONSE");
      }
      if (choice.finish_reason !== "length") return choice.message;
    }
    throw new AppError(
      "Ответ GigaChat оказался слишком длинным. Попробуйте уточнить или сократить запрос.",
      502,
      "AI_RESPONSE_TRUNCATED",
    );
  }

  private async requestCompletion(
    body: Record<string, unknown>,
    timeoutMs = REQUEST_TIMEOUT_MS,
  ): Promise<unknown> {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const token = await this.getAccessToken();
      const response = await this.fetchWithTimeout(
        COMPLETIONS_URL,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(body),
        },
        timeoutMs,
      );

      if (response.status === 401 && attempt === 0) {
        this.cachedToken = undefined;
        continue;
      }
      if (response.status === 401 || response.status === 403) {
        throw new AppError("GigaChat отклонил авторизацию", 502, "AI_PROVIDER_AUTH_FAILED");
      }
      if (response.status === 429) {
        throw new AppError("Превышен лимит запросов GigaChat", 429, "AI_PROVIDER_RATE_LIMITED");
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
      throw new AppError("Превышен лимит авторизации GigaChat", 429, "AI_PROVIDER_RATE_LIMITED");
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

  private async fetchWithTimeout(
    url: string,
    init: GigaChatRequest,
    timeoutMs = REQUEST_TIMEOUT_MS,
  ): Promise<GigaChatResponse> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await this.fetchFunction(url, { ...init, signal: controller.signal });
    } catch (error) {
      if (controller.signal.aborted) {
        throw new AppError("GigaChat не ответил за отведённое время", 504, "AI_PROVIDER_TIMEOUT");
      }
      const cause = isRecord(error) && isRecord(error.cause) ? error.cause : undefined;
      const code = typeof cause?.code === "string" ? cause.code : undefined;
      if (code && CERTIFICATE_ERRORS.has(code)) {
        console.warn("GigaChat TLS error", { host: new URL(url).host, code });
        throw new AppError(
          "Не удалось проверить сертификат GigaChat",
          502,
          "AI_PROVIDER_TLS_FAILED",
        );
      }
      console.warn("GigaChat connection failed", {
        host: new URL(url).host,
        code: code ?? "UNKNOWN",
      });
      throw new AppError(
        "Не удалось подключиться к GigaChat. Попробуйте позже.",
        503,
        "AI_PROVIDER_UNAVAILABLE",
      );
    } finally {
      clearTimeout(timeout);
    }
  }

  private async readJson(response: GigaChatResponse): Promise<unknown> {
    try {
      return await response.json();
    } catch {
      throw new AppError("GigaChat вернул некорректный ответ", 502, "AI_INVALID_RESPONSE");
    }
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
