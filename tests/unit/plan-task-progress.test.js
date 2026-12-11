const assert = require("node:assert/strict");
const { describe, it } = require("node:test");

const pool = require("../../server/dist/models/database").default;
const { PlanTaskModel } = require("../../server/dist/models/PlanTask");

const USER_ID = "00000000-0000-4000-8000-000000000401";
const DREAM_ID = "00000000-0000-4000-8000-000000000402";
const STAGE_ID = "00000000-0000-4000-8000-000000000403";
const FIRST_TASK_ID = "00000000-0000-4000-8000-000000000404";
const SECOND_TASK_ID = "00000000-0000-4000-8000-000000000405";

describe("Plan task completion progress", () => {
  it("updates task, stage, and dream progress in one transaction", async () => {
    const state = {
      tasks: new Map([
        [FIRST_TASK_ID, { id: FIRST_TASK_ID, stage_id: STAGE_ID, is_completed: false }],
        [SECOND_TASK_ID, { id: SECOND_TASK_ID, stage_id: STAGE_ID, is_completed: false }],
      ]),
      stage: { progress: 0, status: "pending" },
      dreamProgress: 0,
      transactionCommands: [],
      releaseCount: 0,
    };
    const originalConnect = pool.connect;

    pool.connect = async () => ({
      query: async (sql, values = []) => {
        const query = sql.replace(/\s+/g, " ").trim();
        if (["BEGIN", "COMMIT", "ROLLBACK"].includes(query)) {
          state.transactionCommands.push(query);
          return { rows: [] };
        }
        if (query.startsWith("SELECT pt.stage_id, ps.dream_id")) {
          const task = state.tasks.get(values[0]);
          return {
            rows: task ? [{ stage_id: task.stage_id, dream_id: DREAM_ID }] : [],
          };
        }
        if (query.startsWith("UPDATE plan_tasks pt")) {
          const taskId = values[values.length - 2];
          const task = state.tasks.get(taskId);
          if (!task) return { rows: [] };
          task.is_completed = values[0];
          return { rows: [task] };
        }
        if (query.includes("UPDATE plan_stages ps")) {
          const tasks = [...state.tasks.values()].filter(
            (task) => task.stage_id === values[0],
          );
          const completed = tasks.filter((task) => task.is_completed).length;
          state.stage.progress = Math.round((completed / tasks.length) * 100);
          state.stage.status =
            completed === 0 ? "pending" : completed === tasks.length ? "completed" : "in_progress";
          return { rows: [{ dream_id: DREAM_ID }] };
        }
        if (query.includes("UPDATE dreams d")) {
          const tasks = [...state.tasks.values()];
          state.dreamProgress = Math.round(
            (tasks.filter((task) => task.is_completed).length / tasks.length) * 100,
          );
          return { rows: [] };
        }
        throw new Error(`Unexpected SQL in plan-task progress test: ${query}`);
      },
      release: () => {
        state.releaseCount += 1;
      },
    });

    try {
      await PlanTaskModel.updateById(FIRST_TASK_ID, USER_ID, { is_completed: true });

      assert.equal(state.tasks.get(FIRST_TASK_ID).is_completed, true);
      assert.equal(state.stage.progress, 50);
      assert.equal(state.stage.status, "in_progress");
      assert.equal(state.dreamProgress, 50);
      assert.deepEqual(state.transactionCommands, ["BEGIN", "COMMIT"]);

      await PlanTaskModel.updateById(SECOND_TASK_ID, USER_ID, { is_completed: true });

      assert.equal(state.stage.progress, 100);
      assert.equal(state.stage.status, "completed");
      assert.equal(state.dreamProgress, 100);
      assert.deepEqual(state.transactionCommands, ["BEGIN", "COMMIT", "BEGIN", "COMMIT"]);
      assert.equal(state.releaseCount, 2);
    } finally {
      pool.connect = originalConnect;
    }
  });
});
