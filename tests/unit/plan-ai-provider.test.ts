import assert from "node:assert/strict";

import { afterEach, describe, expect, it, jest } from "@jest/globals";

import { AppError } from "../../server/src/middleware/errorHandler";
import { GigaChatPlanProvider } from "../../server/src/services/planAi/gigachatProvider";
import { parsePlanDraft } from "../../server/src/services/planAi/planDraft";

const validPlan = {
  stages: [
    {
      title: "Подготовка",
      tasks: [
        {
          title: "Составить бюджет",
          description: "Оценить основные расходы",
          deadline: "2027-01-15",
        },
      ],
    },
  ],
};

afterEach(() => {
  jest.restoreAllMocks();
});

describe("Получение плана от GigaChat", () => {
  it("возвращает план при повторном запросе без повторной авторизации", async () => {
    let authCalls = 0;
    const provider = new GigaChatPlanProvider(
      { authKey: "test-authorization-key", scope: "GIGACHAT_API_PERS", model: "GigaChat-2-Pro" },
      async (url) => {
        if (url.includes("/oauth")) {
          authCalls += 1;
          return new Response(
            JSON.stringify({
              access_token: "test-access-token",
              expires_at: Math.floor(Date.now() / 1000) + 1800,
            }),
            { status: 200 },
          );
        }
        return new Response(
          JSON.stringify({ choices: [{ message: { content: JSON.stringify(validPlan) } }] }),
          { status: 200 },
        );
      },
    );

    const dream = {
      id: "dream-id",
      title: "Учиться готовить",
      description: null,
      target_date: null,
    };
    assert.deepEqual(await provider.generatePlan(dream), validPlan);
    assert.deepEqual(await provider.generatePlan(dream), validPlan);

    assert.equal(authCalls, 1);
  });

  it("сообщает об ошибке, если обе попытки вернули неполный план", async () => {
    let attempts = 0;
    const provider = new GigaChatPlanProvider(
      { authKey: "test-authorization-key", scope: "GIGACHAT_API_PERS", model: "GigaChat-2-Pro" },
      async (url) => {
        if (url.includes("/oauth")) {
          return new Response(
            JSON.stringify({
              access_token: "test-access-token",
              expires_at: Math.floor(Date.now() / 1000) + 1800,
            }),
            { status: 200 },
          );
        }
        attempts += 1;
        return new Response(
          JSON.stringify({
            choices: [
              {
                finish_reason: "length",
                message: { content: '{"stages":[' },
              },
            ],
          }),
          { status: 200 },
        );
      },
    );

    await assert.rejects(
      provider.generatePlan({
        id: "dream-id",
        title: "Учиться готовить",
        description: null,
        target_date: null,
      }),
      (error) =>
        error instanceof AppError &&
        error.code === "AI_RESPONSE_TRUNCATED" &&
        error.statusCode === 502,
    );
    assert.equal(attempts, 2);
  });

  it("получает полный план со второй попытки после обрыва ответа", async () => {
    let attempts = 0;
    const provider = new GigaChatPlanProvider(
      { authKey: "test-authorization-key", scope: "GIGACHAT_API_PERS", model: "GigaChat-3-Ultra" },
      async (url) => {
        if (url.includes("/oauth"))
          return new Response(
            JSON.stringify({
              access_token: "token",
              expires_at: Math.floor(Date.now() / 1000) + 1800,
            }),
          );
        attempts += 1;
        return new Response(
          JSON.stringify({
            choices: [
              attempts === 1
                ? { finish_reason: "length", message: { content: '{"stages":[' } }
                : { finish_reason: "stop", message: { content: JSON.stringify(validPlan) } },
            ],
          }),
        );
      },
    );
    const result = await provider.generatePlan({
      id: "dream-id",
      title: "Учиться готовить",
      description: null,
      target_date: null,
    });
    assert.deepEqual(result, validPlan);
    assert.equal(attempts, 2);
  });

  it("отклоняет план с несуществующей датой", () => {
    const malformedPlan = {
      stages: [
        {
          title: "Этап",
          tasks: [{ title: "Задача", description: "", deadline: "2027-02-30" }],
        },
      ],
    };

    assert.throws(
      () => parsePlanDraft(malformedPlan),
      (error) =>
        error instanceof AppError &&
        error.code === "AI_INVALID_RESPONSE" &&
        error.statusCode === 502,
    );
  });

  it("принимает задачи без описания и срока", () => {
    const plan = {
      stages: [
        {
          title: "Этап",
          tasks: [
            { title: "Подготовить экипировку", description: null, deadline: null },
            { title: "Проверить прогноз" },
          ],
        },
      ],
    };

    assert.deepEqual(parsePlanDraft(plan), {
      stages: [
        {
          title: "Этап",
          tasks: [
            { title: "Подготовить экипировку", description: null, deadline: null },
            { title: "Проверить прогноз", description: null, deadline: null },
          ],
        },
      ],
    });
  });

  it("скрывает ключ авторизации при ошибке соединения", async () => {
    const warning = jest.spyOn(console, "warn").mockImplementation(() => {});
    const secret = "private-test-auth-key";
    const provider = new GigaChatPlanProvider(
      { authKey: secret, scope: "GIGACHAT_API_PERS", model: "GigaChat-2-Pro" },
      async () => {
        throw new Error(`request failed with ${secret}`);
      },
    );

    await assert.rejects(
      provider.generatePlan({
        id: "dream-id",
        title: "Учиться готовить",
        description: null,
        target_date: null,
      }),
      (error) =>
        error instanceof AppError &&
        error.code === "AI_PROVIDER_UNAVAILABLE" &&
        !error.message.includes(secret),
    );
    expect(JSON.stringify(warning.mock.calls)).not.toContain(secret);
  });

  it("возвращает ошибку 429 при превышении лимита запросов", async () => {
    const provider = new GigaChatPlanProvider(
      { authKey: "key", scope: "GIGACHAT_API_PERS", model: "GigaChat-3-Ultra" },
      async () => new Response(null, { status: 429 }),
    );
    await assert.rejects(
      provider.generatePlan({
        id: "dream-id",
        title: "Рисовать",
        description: null,
        target_date: null,
      }),
      (error) =>
        error instanceof AppError &&
        error.code === "AI_PROVIDER_RATE_LIMITED" &&
        error.statusCode === 429,
    );
  });
});
