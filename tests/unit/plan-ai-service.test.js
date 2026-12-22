const assert = require("node:assert/strict");
const { describe, it } = require("@jest/globals");

jest.mock("../../server/src/models/database", () => ({
  __esModule: true,
  default: {
    query: () => {
      throw new Error("Unexpected real database query");
    },
    connect: () => {
      throw new Error("Unexpected real database connection");
    },
  },
}));

const { DreamModel } = require("../../server/src/models");
const { PlanAiService } = require("../../server/src/services/planAi/planService");

const DREAM_ID = "00000000-0000-4000-8000-000000000301";
const USER_ID = "00000000-0000-4000-8000-000000000302";
const STAGE_ID = "00000000-0000-4000-8000-000000000303";
const SECOND_DREAM_ID = "00000000-0000-4000-8000-000000000306";

const validDraft = {
  stages: [
    {
      title: "Следующий этап",
      tasks: [{ title: "Начать занятие", description: "", deadline: "" }],
    },
  ],
};
const normalizedDraft = {
  stages: [
    {
      title: "Следующий этап",
      tasks: [{ title: "Начать занятие", description: null, deadline: null }],
    },
  ],
};

const createInitialPlan = () => {
  const stage = {
    id: STAGE_ID,
    dream_id: DREAM_ID,
    title: "Текущий этап",
    stage_order: 1,
    status: "in_progress",
    progress: 50,
    created_at: new Date("2026-12-01T00:00:00.000Z"),
    updated_at: new Date("2026-12-02T00:00:00.000Z"),
  };
  const completedTask = {
    id: "00000000-0000-4000-8000-000000000304",
    stage_id: STAGE_ID,
    title: "Уже сделано",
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
    id: "00000000-0000-4000-8000-000000000305",
    title: "Ещё предстоит",
    is_completed: false,
    task_order: 2,
  };

  return {
    stages: new Map([[stage.id, stage]]),
    tasks: new Map([
      [completedTask.id, completedTask],
      [unfinishedTask.id, unfinishedTask],
    ]),
    proposals: new Map(),
    queries: [],
    nextId: 306,
    progress: 50,
    subscriptionStatus: "free",
    freeAiDreamId: null,
  };
};

const createFakeDatabase = (state) => {
  const client = {
    async query(sql, values = []) {
      const query = sql.replace(/\s+/g, " ").trim();
      state.queries.push(query);

      if (["BEGIN", "COMMIT", "ROLLBACK"].includes(query)) {
        return { rows: [], rowCount: 0 };
      }
      if (query.startsWith("SELECT subscription_status, free_ai_dream_id")) {
        return {
          rows:
            values[0] === USER_ID
              ? [
                  {
                    subscription_status: state.subscriptionStatus,
                    free_ai_dream_id: state.freeAiDreamId,
                  },
                ]
              : [],
        };
      }
      if (query.startsWith("UPDATE users SET free_ai_dream_id")) {
        state.freeAiDreamId = values[0];
        return { rows: [{ id: values[1] }], rowCount: 1 };
      }
      if (query.startsWith("SELECT id FROM dreams")) {
        return { rows: values[1] === USER_ID ? [{ id: values[0] }] : [] };
      }
      if (query.startsWith("SELECT * FROM plan_stages")) {
        return {
          rows: [...state.stages.values()]
            .filter((stage) => stage.dream_id === values[0])
            .sort((left, right) => left.stage_order - right.stage_order)
            .map((stage) => ({ ...stage })),
        };
      }
      if (query.startsWith("SELECT * FROM plan_tasks")) {
        const stageIds = new Set(values[0]);
        return {
          rows: [...state.tasks.values()]
            .filter((task) => stageIds.has(task.stage_id))
            .sort((left, right) => left.task_order - right.task_order)
            .map((task) => ({ ...task })),
        };
      }
      if (query.startsWith("DELETE FROM plan_ai_proposals")) {
        for (const [id, proposal] of state.proposals) {
          if (proposal.expires_at <= new Date()) state.proposals.delete(id);
        }
        return { rows: [], rowCount: 0 };
      }
      if (query.startsWith("INSERT INTO plan_ai_proposals")) {
        const id = `00000000-0000-4000-8000-${String(state.nextId++).padStart(12, "0")}`;
        const proposal = {
          id,
          dream_id: values[0],
          user_id: values[1],
          draft: JSON.parse(values[2]),
          source_plan_fingerprint: values[3],
          expires_at: new Date(Date.now() + 30 * 60_000),
          consumed_at: null,
        };
        state.proposals.set(id, proposal);
        return { rows: [{ id, expires_at: proposal.expires_at }], rowCount: 1 };
      }
      if (query.startsWith("SELECT id, draft, source_plan_fingerprint")) {
        const proposal = state.proposals.get(values[0]);
        if (!proposal || proposal.dream_id !== values[1] || proposal.user_id !== values[2]) {
          return { rows: [], rowCount: 0 };
        }
        return { rows: [{ ...proposal }], rowCount: 1 };
      }
      if (query.startsWith("DELETE FROM plan_tasks")) {
        for (const [id, task] of state.tasks) {
          if (state.stages.get(task.stage_id)?.dream_id === values[0] && !task.is_completed) {
            state.tasks.delete(id);
          }
        }
        return { rows: [], rowCount: 0 };
      }
      if (query.startsWith("DELETE FROM plan_stages")) {
        for (const [id, stage] of state.stages) {
          const hasTasks = [...state.tasks.values()].some((task) => task.stage_id === id);
          if (stage.dream_id === values[0] && !hasTasks) state.stages.delete(id);
        }
        return { rows: [], rowCount: 0 };
      }
      if (query.startsWith("UPDATE plan_stages")) {
        for (const stage of state.stages.values()) {
          if (stage.dream_id === values[0]) {
            stage.status = "completed";
            stage.progress = 100;
          }
        }
        return { rows: [], rowCount: 0 };
      }
      if (query.startsWith("INSERT INTO plan_stages")) {
        const stage = {
          id: `00000000-0000-4000-8000-${String(state.nextId++).padStart(12, "0")}`,
          dream_id: values[0],
          title: values[1],
          stage_order: values[2],
          status: "pending",
          progress: 0,
          created_at: new Date(),
          updated_at: new Date(),
        };
        state.stages.set(stage.id, stage);
        return { rows: [stage], rowCount: 1 };
      }
      if (query.startsWith("INSERT INTO plan_tasks")) {
        const task = {
          id: `00000000-0000-4000-8000-${String(state.nextId++).padStart(12, "0")}`,
          stage_id: values[0],
          title: values[1],
          description: values[2],
          task_order: values[3],
          deadline: values[4] || null,
          is_completed: false,
          is_ai_generated: values[5],
          created_at: new Date(),
          updated_at: new Date(),
        };
        state.tasks.set(task.id, task);
        return { rows: [task], rowCount: 1 };
      }
      if (query.startsWith("SELECT COUNT(*)")) {
        const tasks = [...state.tasks.values()].filter(
          (task) => state.stages.get(task.stage_id)?.dream_id === values[0],
        );
        return {
          rows: [
            {
              total: String(tasks.length),
              completed: String(tasks.filter((task) => task.is_completed).length),
            },
          ],
        };
      }
      if (query.startsWith("UPDATE dreams SET progress")) {
        state.progress = values[0];
        return { rows: [], rowCount: 1 };
      }
      if (query.startsWith("UPDATE plan_ai_proposals")) {
        const proposal = state.proposals.get(values[0]);
        if (!proposal || proposal.consumed_at) return { rows: [], rowCount: 0 };
        if (query.includes("SET draft =")) {
          if (
            proposal.dream_id !== values[1] ||
            proposal.user_id !== values[2] ||
            proposal.expires_at <= new Date()
          ) {
            return { rows: [], rowCount: 0 };
          }
          proposal.draft = JSON.parse(values[3]);
          proposal.expires_at = new Date(Date.now() + 30 * 60_000);
          return {
            rows: [{ id: proposal.id, expires_at: proposal.expires_at }],
            rowCount: 1,
          };
        }
        proposal.consumed_at = new Date();
        return { rows: [{ id: proposal.id }], rowCount: 1 };
      }
      throw new Error(`Unexpected proposal persistence SQL: ${query}`);
    },
    release() {},
  };
  return { connect: async () => client };
};

const createDreamSnapshot = (state, dreamId = DREAM_ID) => ({
  id: dreamId,
  user_id: USER_ID,
  title: "Учиться готовить",
  description: "Освоить базовые навыки",
  target_date: null,
  stages: [...state.stages.values()]
    .filter((stage) => stage.dream_id === dreamId)
    .sort((left, right) => left.stage_order - right.stage_order)
    .map((stage) => ({
      ...stage,
      tasks: [...state.tasks.values()]
        .filter((task) => task.stage_id === stage.id)
        .sort((left, right) => left.task_order - right.task_order)
        .map((task) => ({
          ...task,
          deadline:
            task.deadline instanceof Date
              ? [
                  task.deadline.getFullYear(),
                  String(task.deadline.getMonth() + 1).padStart(2, "0"),
                  String(task.deadline.getDate()).padStart(2, "0"),
                ].join("-")
              : task.deadline,
        })),
    })),
});

const withDreamModel = async (state, callback) => {
  const originalFind = DreamModel.findByIdWithPlanForUser;
  DreamModel.findByIdWithPlanForUser = async (dreamId, userId) =>
    [DREAM_ID, SECOND_DREAM_ID].includes(dreamId) && userId === USER_ID
      ? createDreamSnapshot(state, dreamId)
      : undefined;
  try {
    await callback();
  } finally {
    DreamModel.findByIdWithPlanForUser = originalFind;
  }
};

const createService = (
  state,
  generatedDraft = validDraft,
  revisedDraft = generatedDraft,
  revisions = [],
) =>
  new PlanAiService(
    () => ({
      async generatePlan() {
        return generatedDraft;
      },
      async revisePlan(_dream, _stages, instruction, currentDraft) {
        revisions.push({ instruction, currentDraft });
        return revisedDraft;
      },
    }),
    createFakeDatabase(state),
  );

describe("AI plan revision proposals", () => {
  it("returns an initial proposal and saves it only after confirmation", async () => {
    const state = createInitialPlan();
    state.stages.clear();
    state.tasks.clear();
    const service = createService(state);

    await withDreamModel(state, async () => {
      const proposal = await service.generate(DREAM_ID, USER_ID);

      assert.deepEqual(proposal.plan, normalizedDraft);
      assert.equal(state.proposals.has(proposal.proposalId), true);
      assert.equal(state.freeAiDreamId, DREAM_ID);
      assert.equal(state.stages.size, 0);
      assert.equal(state.tasks.size, 0);
      assert.equal(
        state.queries.some((query) => query.startsWith("INSERT INTO plan_stages")),
        false,
      );
      assert.equal(
        state.queries.some((query) => query.startsWith("INSERT INTO plan_tasks")),
        false,
      );

      const dream = await service.confirmRevision(DREAM_ID, USER_ID, proposal.proposalId);

      assert.equal(dream.stages.length, 1);
      assert.equal(dream.stages[0].tasks[0].is_ai_generated, true);
      assert.equal(
        state.queries.some((query) => query.startsWith("INSERT INTO plan_stages")),
        true,
      );
      assert.equal(
        state.queries.some((query) => query.startsWith("INSERT INTO plan_tasks")),
        true,
      );
    });
  });

  it("does not create a proposal for an invalid initial plan", async () => {
    const state = createInitialPlan();
    state.stages.clear();
    state.tasks.clear();
    const service = createService(state, { stages: [] });

    await withDreamModel(state, async () => {
      await assert.rejects(
        service.generate(DREAM_ID, USER_ID),
        (error) => error.code === "AI_INVALID_RESPONSE",
      );
    });
    assert.equal(state.proposals.size, 0);
    assert.equal(state.freeAiDreamId, null);
    assert.equal(state.stages.size, 0);
    assert.equal(state.tasks.size, 0);
  });

  it("allows unlimited AI chat on the free dream and blocks AI on other dreams", async () => {
    const state = createInitialPlan();
    state.stages.clear();
    state.tasks.clear();
    const service = createService(state);

    await withDreamModel(state, async () => {
      const proposal = await service.generate(DREAM_ID, USER_ID);
      const revisedProposal = await service.revise(
        DREAM_ID,
        USER_ID,
        "Уточни этот же план",
        proposal.proposalId,
      );

      assert.equal(revisedProposal.proposalId, proposal.proposalId);
      assert.equal(state.freeAiDreamId, DREAM_ID);
      await assert.rejects(
        service.generate(SECOND_DREAM_ID, USER_ID),
        (error) => error.code === "AI_FREE_DREAM_LIMIT_REACHED",
      );
      await assert.rejects(
        service.revise(SECOND_DREAM_ID, USER_ID, "Составь другой план"),
        (error) => error.code === "AI_FREE_DREAM_LIMIT_REACHED",
      );
    });
  });

  it("does not limit AI plans for Pro subscribers", async () => {
    const state = createInitialPlan();
    state.stages.clear();
    state.tasks.clear();
    state.subscriptionStatus = "pro";
    const service = createService(state);

    await withDreamModel(state, async () => {
      await service.generate(DREAM_ID, USER_ID);
      await service.generate(SECOND_DREAM_ID, USER_ID);
    });

    assert.equal(state.proposals.size, 2);
    assert.equal(state.freeAiDreamId, null);
  });

  it("revises a saved plan as a proposal and applies it only once after confirmation", async () => {
    const state = createInitialPlan();
    const service = createService(state);

    await withDreamModel(state, async () => {
      const proposal = await service.revise(DREAM_ID, USER_ID, "Сделай план короче");

      assert.deepEqual(proposal.plan, normalizedDraft);
      assert.equal(state.proposals.has(proposal.proposalId), true);
      assert.equal(state.tasks.size, 2);
      assert.equal(state.stages.size, 1);
      assert.equal(
        state.queries.some((query) => query.startsWith("DELETE FROM plan_tasks")),
        false,
      );
      assert.equal(
        state.queries.some((query) => query.startsWith("INSERT INTO plan_stages")),
        false,
      );

      await assert.rejects(
        service.confirmRevision(
          DREAM_ID,
          "00000000-0000-4000-8000-000000000399",
          proposal.proposalId,
        ),
        (error) => error.code === "DREAM_NOT_FOUND",
      );
      assert.equal(state.tasks.size, 2);

      await service.confirmRevision(DREAM_ID, USER_ID, proposal.proposalId);

      assert.equal(state.tasks.get("00000000-0000-4000-8000-000000000304").is_completed, true);
      assert.equal(state.tasks.get("00000000-0000-4000-8000-000000000304").title, "Уже сделано");
      assert.equal(state.tasks.has("00000000-0000-4000-8000-000000000305"), false);
      assert.equal(state.stages.get(STAGE_ID).status, "completed");
      assert.equal(state.stages.get(STAGE_ID).progress, 100);
      assert.equal(
        [...state.tasks.values()].some(
          (task) => task.title === "Начать занятие" && task.is_ai_generated,
        ),
        true,
      );
      assert.equal(state.proposals.get(proposal.proposalId).consumed_at instanceof Date, true);
      assert.equal(state.progress, 50);
      assert.equal(state.queries[state.queries.length - 1], "COMMIT");

      await assert.rejects(
        service.confirmRevision(DREAM_ID, USER_ID, proposal.proposalId),
        (error) => error.code === "PLAN_PROPOSAL_ALREADY_USED",
      );
    });
  });

  it("rejects confirmation of an older draft after another revision of the same proposal", async () => {
    const state = createInitialPlan();
    state.stages.clear();
    state.tasks.clear();
    const revisedDraft = {
      stages: [
        {
          title: "Уточнённый этап",
          tasks: [{ title: "Новая задача", description: "", deadline: "" }],
        },
      ],
    };
    const service = createService(state, validDraft, revisedDraft);
    await withDreamModel(state, async () => {
      const original = await service.generate(DREAM_ID, USER_ID);
      const latest = await service.revise(DREAM_ID, USER_ID, "Исправь план", original.proposalId);
      await assert.rejects(
        service.confirmRevision(DREAM_ID, USER_ID, original.proposalId, undefined, original.plan),
        (error) => error.code === "PLAN_PROPOSAL_CHANGED_DURING_REVISION",
      );
      assert.equal(state.proposals.get(original.proposalId).consumed_at, null);
      assert.equal(state.tasks.size, 0);
      assert.equal(state.queries[state.queries.length - 1], "ROLLBACK");
      await service.confirmRevision(DREAM_ID, USER_ID, latest.proposalId, undefined, latest.plan);
      assert.equal([...state.tasks.values()][0].title, "Новая задача");
    });
  });

  it("does not mistake DATE values from PostgreSQL for plan changes across time zones", async () => {
    const previousTimezone = process.env.TZ;
    process.env.TZ = "Europe/Moscow";
    try {
      const state = createInitialPlan();
      state.tasks.get("00000000-0000-4000-8000-000000000305").deadline = new Date(2026, 11, 25);
      const service = createService(state);

      await withDreamModel(state, async () => {
        const proposal = await service.revise(DREAM_ID, USER_ID, "Пересмотри оставшиеся задачи");
        assert.deepEqual(proposal.plan, normalizedDraft);
        assert.equal(state.proposals.has(proposal.proposalId), true);
      });
    } finally {
      if (previousTimezone === undefined) delete process.env.TZ;
      else process.env.TZ = previousTimezone;
    }
  });

  it("updates a pending initial proposal from the latest instruction without persisting the plan", async () => {
    const state = createInitialPlan();
    state.stages.clear();
    state.tasks.clear();
    const revisedDraft = {
      stages: [
        {
          title: "Уточнённый этап",
          tasks: [{ title: "Попробовать рецепт", description: "", deadline: "" }],
        },
      ],
    };
    const revisions = [];
    const service = createService(state, validDraft, revisedDraft, revisions);

    await withDreamModel(state, async () => {
      const initialProposal = await service.generate(DREAM_ID, USER_ID);
      const updatedProposal = await service.revise(
        DREAM_ID,
        USER_ID,
        "Сделай план проще",
        initialProposal.proposalId,
      );

      assert.equal(updatedProposal.proposalId, initialProposal.proposalId);
      assert.deepEqual(updatedProposal.plan.stages[0].tasks[0].title, "Попробовать рецепт");
      assert.equal(state.proposals.size, 1);
      assert.equal(state.stages.size, 0);
      assert.equal(state.tasks.size, 0);
      assert.deepEqual(revisions[0].currentDraft, normalizedDraft);

      await service.confirmRevision(DREAM_ID, USER_ID, updatedProposal.proposalId);

      assert.equal(
        [...state.tasks.values()].some((task) => task.title === "Попробовать рецепт"),
        true,
      );
      assert.equal(
        [...state.tasks.values()].some((task) => task.title === "Начать занятие"),
        false,
      );
    });
  });

  it("does not apply an expired or stale proposal", async () => {
    for (const failure of ["expired", "stale"]) {
      const state = createInitialPlan();
      const service = createService(state);

      await withDreamModel(state, async () => {
        const proposal = await service.revise(DREAM_ID, USER_ID, "Измени оставшиеся шаги");
        const storedProposal = state.proposals.get(proposal.proposalId);
        if (failure === "expired") {
          storedProposal.expires_at = new Date(Date.now() - 1);
        } else {
          const unfinishedTask = state.tasks.get("00000000-0000-4000-8000-000000000305");
          unfinishedTask.title = "Изменено вручную";
          unfinishedTask.updated_at = new Date("2026-12-03T00:00:00.000Z");
        }

        const expectedCode =
          failure === "expired" ? "PLAN_PROPOSAL_EXPIRED" : "PLAN_CHANGED_DURING_REVISION";
        await assert.rejects(
          service.confirmRevision(DREAM_ID, USER_ID, proposal.proposalId),
          (error) => error.code === expectedCode,
        );
        assert.equal(
          state.queries.some((query) => query.startsWith("DELETE FROM plan_tasks")),
          false,
        );
      });
    }
  });

  it("rejects an invalid model draft before creating a proposal", async () => {
    const state = createInitialPlan();
    const service = createService(state, { stages: [] });

    await withDreamModel(state, async () => {
      await assert.rejects(
        service.revise(DREAM_ID, USER_ID, "Измени план"),
        (error) => error.code === "AI_INVALID_RESPONSE",
      );
    });

    assert.equal(state.proposals.size, 0);
    assert.equal(state.freeAiDreamId, null);
  });
});
