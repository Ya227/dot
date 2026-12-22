const assert = require("node:assert/strict");
const { describe, it } = require("@jest/globals");

const { GigaChatPlanProvider } = require("../../server/src/services/planAi/gigachatProvider");
const { parsePlanDraft } = require("../../server/src/services/planAi/planDraft");
const {
  PLAN_GENERATION_SYSTEM_PROMPT,
  PLAN_REVISION_SYSTEM_PROMPT,
} = require("../../server/src/services/planAi/prompts");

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

describe("GigaChat plan provider", () => {
  it("uses structured output and reuses a valid OAuth token", async () => {
    const calls = [];
    const provider = new GigaChatPlanProvider(
      { authKey: "test-authorization-key", scope: "GIGACHAT_API_PERS", model: "GigaChat-2-Pro" },
      async (url, init) => {
        calls.push({ url, init });
        if (url.includes("/oauth")) {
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

    const authCalls = calls.filter((call) => call.url.includes("/oauth"));
    const completionCalls = calls.filter((call) => call.url.includes("/chat/completions"));
    assert.equal(authCalls.length, 1);
    assert.equal(completionCalls.length, 2);
    assert.equal(authCalls[0].init.headers.Authorization, "Basic test-authorization-key");
    assert.equal(new URLSearchParams(authCalls[0].init.body).get("scope"), "GIGACHAT_API_PERS");

    const requestBody = JSON.parse(completionCalls[0].init.body);
    assert.equal(requestBody.model, "GigaChat-2-Pro");
    assert.equal(requestBody.max_tokens, 8192);
    assert.equal(requestBody.response_format.type, "json_schema");
    assert.equal(requestBody.response_format.strict, true);
    assert.equal(completionCalls[0].init.headers.Authorization, "Bearer test-access-token");
  });

  it("recognizes millisecond OAuth expiration values and refreshes near expiry", async () => {
    let authCalls = 0;
    const provider = new GigaChatPlanProvider(
      { authKey: "test-authorization-key", scope: "GIGACHAT_API_PERS", model: "GigaChat-2-Pro" },
      async (url) => {
        if (url.includes("/oauth")) {
          authCalls += 1;
          return new Response(
            JSON.stringify({
              access_token: `test-access-token-${authCalls}`,
              expires_at: Date.now() + 30_000,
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

    await provider.generatePlan(dream);
    await provider.generatePlan(dream);

    assert.equal(authCalls, 2);
  });

  it("sends separate Russian system instructions for generation and revision", async () => {
    const completionBodies = [];
    const provider = new GigaChatPlanProvider(
      { authKey: "test-authorization-key", scope: "GIGACHAT_API_PERS", model: "GigaChat-2-Pro" },
      async (url, init) => {
        if (url.includes("/oauth")) {
          return new Response(
            JSON.stringify({
              access_token: "test-access-token",
              expires_at: Math.floor(Date.now() / 1000) + 1800,
            }),
            { status: 200 },
          );
        }
        completionBodies.push(JSON.parse(init.body));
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
    const stage = {
      id: "stage-id",
      dream_id: dream.id,
      title: "Первые шаги",
      stage_order: 1,
      status: "in_progress",
      progress: 50,
      created_at: new Date(),
      updated_at: new Date(),
      tasks: [
        {
          id: "done-task",
          stage_id: "stage-id",
          title: "Выбрать цель",
          description: null,
          is_completed: true,
          is_ai_generated: false,
          deadline: null,
          task_order: 1,
          created_at: new Date(),
          updated_at: new Date(),
        },
        {
          id: "open-task",
          stage_id: "stage-id",
          title: "Выбрать расписание",
          description: null,
          is_completed: false,
          is_ai_generated: false,
          deadline: null,
          task_order: 2,
          created_at: new Date(),
          updated_at: new Date(),
        },
      ],
    };

    const pendingDraft = {
      stages: [
        {
          title: "Новый вариант",
          tasks: [
            {
              title: "Подобрать простые рецепты",
              description: "Начать с одного блюда",
              deadline: null,
            },
          ],
        },
      ],
    };

    await provider.generatePlan(dream);
    await provider.revisePlan(dream, [stage], "Сделай оставшиеся шаги короче");
    await provider.revisePlan(dream, [stage], "Сделай ещё проще", pendingDraft);

    assert.equal(completionBodies[0].messages[0].role, "system");
    assert.equal(completionBodies[0].messages[0].content, PLAN_GENERATION_SYSTEM_PROMPT);
    assert.equal(completionBodies[1].messages[0].role, "system");
    assert.equal(completionBodies[1].messages[0].content, PLAN_REVISION_SYSTEM_PROMPT);
    assert.equal(completionBodies[0].response_format.type, "json_schema");
    assert.equal(completionBodies[0].response_format.strict, true);

    const revisionMessage = completionBodies[1].messages[1].content;
    const contextJson = revisionMessage.match(/\{"today":.*\}$/);
    assert.ok(contextJson);
    const revisionContext = JSON.parse(contextJson[0]);
    assert.match(revisionMessage, /Скорректируй незавершённую часть плана/);
    assert.equal(revisionContext.user_instruction, "Сделай оставшиеся шаги короче");
    assert.equal(revisionContext.completed_tasks_to_preserve[0].tasks[0].title, "Выбрать цель");

    const iterativeRevisionMessage = completionBodies[2].messages[1].content;
    const iterativeContextJson = iterativeRevisionMessage.match(/\{"today":.*\}$/);
    assert.ok(iterativeContextJson);
    const iterativeContext = JSON.parse(iterativeContextJson[0]);
    assert.equal(iterativeContext.user_instruction, "Сделай ещё проще");
    assert.equal(
      iterativeContext.current_unfinished_plan[0].tasks[0].title,
      "Подобрать простые рецепты",
    );
    assert.equal(iterativeContext.completed_tasks_to_preserve[0].tasks[0].title, "Выбрать цель");
  });

  it("reports token-limited completions as truncated", async () => {
    const limits = [];
    const provider = new GigaChatPlanProvider(
      { authKey: "test-authorization-key", scope: "GIGACHAT_API_PERS", model: "GigaChat-2-Pro" },
      async (url, init) => {
        if (url.includes("/oauth")) {
          return new Response(
            JSON.stringify({
              access_token: "test-access-token",
              expires_at: Math.floor(Date.now() / 1000) + 1800,
            }),
            { status: 200 },
          );
        }
        limits.push(JSON.parse(init.body).max_tokens);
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
      (error) => error.code === "AI_RESPONSE_TRUNCATED" && error.statusCode === 502,
    );
    assert.deepEqual(limits, [8192, 16384]);
  });

  it("retries an incomplete plan once with a larger token budget", async () => {
    const limits = [];
    const provider = new GigaChatPlanProvider(
      { authKey: "test-authorization-key", scope: "GIGACHAT_API_PERS", model: "GigaChat-3-Ultra" },
      async (url, init) => {
        if (url.includes("/oauth"))
          return new Response(
            JSON.stringify({
              access_token: "token",
              expires_at: Math.floor(Date.now() / 1000) + 1800,
            }),
          );
        limits.push(JSON.parse(init.body).max_tokens);
        return new Response(
          JSON.stringify({
            choices: [
              limits.length === 1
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
    assert.deepEqual(limits, [8192, 16384]);
  });

  it("rejects malformed or impossible deadlines before persistence", () => {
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
      (error) => error.code === "AI_INVALID_RESPONSE" && error.statusCode === 502,
    );
  });

  it("normalizes missing or null optional task details", () => {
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

  it("rejects extra fields and plans that exceed supported bounds", () => {
    assert.throws(
      () => parsePlanDraft({ ...validPlan, metadata: "unexpected" }),
      (error) => error.code === "AI_INVALID_RESPONSE" && error.statusCode === 502,
    );

    const oversizedPlan = {
      stages: Array.from({ length: 21 }, (_, index) => ({
        title: `Этап ${index + 1}`,
        tasks: [{ title: "Задача", description: "", deadline: "" }],
      })),
    };
    assert.throws(
      () => parsePlanDraft(oversizedPlan),
      (error) => error.code === "AI_INVALID_RESPONSE" && error.statusCode === 502,
    );
  });

  it("does not expose transport failures or credentials in client errors", async () => {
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
      (error) => error.code === "AI_PROVIDER_UNAVAILABLE" && !error.message.includes(secret),
    );
  });

  it("reports certificate failures as an upstream TLS error", async () => {
    const provider = new GigaChatPlanProvider(
      { authKey: "key", scope: "GIGACHAT_API_PERS", model: "GigaChat-3-Ultra" },
      async () => {
        throw new TypeError("fetch failed", { cause: { code: "SELF_SIGNED_CERT_IN_CHAIN" } });
      },
    );
    await assert.rejects(
      provider.generatePlan({
        id: "dream-id",
        title: "Рисовать",
        description: null,
        target_date: null,
      }),
      (error) => error.code === "AI_PROVIDER_TLS_FAILED" && error.statusCode === 502,
    );
  });

  it("reports the provider rate limit with HTTP 429", async () => {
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
      (error) => error.code === "AI_PROVIDER_RATE_LIMITED" && error.statusCode === 429,
    );
  });
});

describe("Plan AI persistence", () => {
  it("keeps completed tasks and replaces only unfinished work transactionally", async () => {
    const oldStage = {
      id: "00000000-0000-4000-8000-000000000201",
      dream_id: "00000000-0000-4000-8000-000000000202",
      title: "Первые шаги",
      stage_order: 1,
      status: "in_progress",
      progress: 50,
      created_at: new Date("2026-12-01T00:00:00.000Z"),
      updated_at: new Date("2026-12-02T00:00:00.000Z"),
    };
    const completedTask = {
      id: "00000000-0000-4000-8000-000000000203",
      stage_id: oldStage.id,
      title: "Выбрать направление",
      description: null,
      is_completed: true,
      is_ai_generated: false,
      deadline: null,
      task_order: 1,
      created_at: new Date("2026-12-01T00:00:00.000Z"),
      updated_at: new Date("2026-12-02T00:00:00.000Z"),
    };
    const unfinishedTask = {
      ...completedTask,
      id: "00000000-0000-4000-8000-000000000204",
      title: "Составить учебный график",
      is_completed: false,
      task_order: 2,
    };
    const stages = new Map([[oldStage.id, { ...oldStage }]]);
    const tasks = new Map([
      [completedTask.id, { ...completedTask }],
      [unfinishedTask.id, { ...unfinishedTask }],
    ]);
    let nextId = 205;
    let dreamProgress;
    const client = {
      async query(sql, values = []) {
        const query = sql.replace(/\s+/g, " ").trim();
        if (["BEGIN", "COMMIT", "ROLLBACK"].includes(query)) return { rows: [] };
        if (query.startsWith("SELECT id FROM dreams")) return { rows: [{ id: values[0] }] };
        if (query.startsWith("SELECT * FROM plan_stages")) {
          return {
            rows: [...stages.values()]
              .filter((stage) => stage.dream_id === values[0])
              .sort((left, right) => left.stage_order - right.stage_order)
              .map((stage) => ({ ...stage })),
          };
        }
        if (query.startsWith("SELECT * FROM plan_tasks")) {
          const ids = new Set(values[0]);
          return {
            rows: [...tasks.values()]
              .filter((task) => ids.has(task.stage_id))
              .sort(
                (left, right) =>
                  left.stage_id.localeCompare(right.stage_id) || left.task_order - right.task_order,
              )
              .map((task) => ({ ...task })),
          };
        }
        if (query.startsWith("DELETE FROM plan_tasks")) {
          for (const [id, task] of tasks) {
            if (stages.get(task.stage_id)?.dream_id === values[0] && !task.is_completed) {
              tasks.delete(id);
            }
          }
          return { rows: [] };
        }
        if (query.startsWith("DELETE FROM plan_stages")) {
          for (const [id, stage] of stages) {
            const hasTasks = [...tasks.values()].some((task) => task.stage_id === id);
            if (stage.dream_id === values[0] && !hasTasks) stages.delete(id);
          }
          return { rows: [] };
        }
        if (query.startsWith("UPDATE plan_stages")) {
          for (const stage of stages.values()) {
            if (stage.dream_id === values[0]) {
              stage.status = "completed";
              stage.progress = 100;
            }
          }
          return { rows: [] };
        }
        if (query.startsWith("INSERT INTO plan_stages")) {
          const stage = {
            id: `00000000-0000-4000-8000-${String(nextId++).padStart(12, "0")}`,
            dream_id: values[0],
            title: values[1],
            stage_order: values[2],
            status: "pending",
            progress: 0,
            created_at: new Date(),
            updated_at: new Date(),
          };
          stages.set(stage.id, stage);
          return { rows: [stage] };
        }
        if (query.startsWith("INSERT INTO plan_tasks")) {
          const task = {
            id: `00000000-0000-4000-8000-${String(nextId++).padStart(12, "0")}`,
            stage_id: values[0],
            title: values[1],
            description: values[2],
            task_order: values[3],
            deadline: values[4],
            is_completed: false,
            is_ai_generated: true,
          };
          tasks.set(task.id, task);
          return { rows: [task] };
        }
        if (query.startsWith("SELECT COUNT(*)")) {
          const dreamTasks = [...tasks.values()].filter(
            (task) => stages.get(task.stage_id)?.dream_id === values[0],
          );
          return {
            rows: [
              {
                total: String(dreamTasks.length),
                completed: String(dreamTasks.filter((task) => task.is_completed).length),
              },
            ],
          };
        }
        if (query.startsWith("UPDATE dreams SET progress")) {
          dreamProgress = values[0];
          return { rows: [] };
        }
        throw new Error(`Unexpected persistence SQL: ${query}`);
      },
      release() {},
    };
    const fakePool = { connect: async () => client };
    const { PlanAiService } = require("../../server/src/services/planAi/planService");
    const service = new PlanAiService(() => ({}), fakePool);

    await service.persistRevisedPlan(
      oldStage.dream_id,
      "00000000-0000-4000-8000-000000000202",
      [{ ...oldStage, tasks: [completedTask, unfinishedTask] }],
      {
        stages: [
          {
            title: "Новый учебный план",
            tasks: [
              {
                title: "Записаться на вводный курс",
                description: "Выбрать удобное расписание",
                deadline: null,
              },
            ],
          },
        ],
      },
    );

    assert.equal(tasks.get(completedTask.id).is_completed, true);
    assert.equal(tasks.get(completedTask.id).title, completedTask.title);
    assert.equal(tasks.has(unfinishedTask.id), false);
    assert.equal(
      [...tasks.values()].some((task) => task.title === "Записаться на вводный курс"),
      true,
    );
    assert.equal(stages.get(oldStage.id).status, "completed");
    assert.equal(dreamProgress, 50);
  });
});
