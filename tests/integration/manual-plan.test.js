const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");

process.env.JWT_SECRET = "test-only-secret-that-is-at-least-32-bytes-long";
const app = require("../../server/dist/app").default;
const pool = require("../../server/dist/models/database").default;
const { createAccessToken } = require("../../server/dist/utils/jwt");

const userId = "00000000-0000-4000-8000-000000000001";
const dreamId = "00000000-0000-4000-8000-000000000002";
const stageId = "00000000-0000-4000-8000-000000000003";
const taskId = "00000000-0000-4000-8000-000000000004";
const removedTaskId = "00000000-0000-4000-8000-000000000005";
const updated_at = "2026-12-12T08:00:00.123456";
const existingStage = { id: stageId, updated_at };
const existingTask = { id: taskId, stage_id: stageId, is_completed: true, updated_at };
const removedTask = { ...existingTask, id: removedTaskId, is_completed: false };
const originalConnect = pool.connect;
let server;
let url;

before(async () => {
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  url = `http://127.0.0.1:${server.address().port}/api/dreams/${dreamId}/plan`;
});

after(async () => {
  pool.connect = originalConnect;
  await new Promise((resolve) => server.close(resolve));
});

const request = (body, authenticate = true) =>
  fetch(url, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      ...(authenticate
        ? {
            Authorization: `Bearer ${createAccessToken({ id: userId, email: "test@example.com" })}`,
          }
        : {}),
    },
    body: JSON.stringify(body),
  });

const mockDatabase = ({
  stages = [],
  tasks = [],
  ownsDream = true,
  failTaskInsert = false,
} = {}) => {
  const calls = [];
  pool.connect = async () => ({
    query: async (sql, params) => {
      const statement = sql.trim().replace(/\s+/g, " ");
      calls.push([statement, params]);
      if (statement.startsWith("SELECT id FROM dreams")) {
        assert.deepEqual(params, [dreamId, userId]);
        return { rows: ownsDream ? [{ id: dreamId }] : [] };
      }
      if (statement.includes("FROM plan_stages") && statement.startsWith("SELECT")) {
        return { rows: stages };
      }
      if (statement.includes("FROM plan_tasks") && statement.startsWith("SELECT")) {
        return { rows: tasks };
      }
      if (statement.startsWith("INSERT INTO plan_stages")) return { rows: [{ id: stageId }] };
      if (statement.startsWith("INSERT INTO plan_tasks") && failTaskInsert) {
        throw new Error("simulated database write failure");
      }
      return { rows: [] };
    },
    release: () => calls.push(["RELEASE"]),
  });
  return calls;
};

const newTask = { title: "Новая задача", deadline: "2026-12-20" };
const newPlan = { baseline: [], stages: [{ title: "Этап", tasks: [newTask] }] };
const editedPlan = {
  baseline: [
    { id: stageId, updated_at },
    { id: taskId, updated_at },
    { id: removedTaskId, updated_at },
  ],
  stages: [
    { id: stageId, title: "Новый заголовок", tasks: [{ id: taskId, title: "Готово" }, newTask] },
  ],
};

test("creates the entire plan in one transaction", async () => {
  const calls = mockDatabase();
  assert.equal((await request(newPlan)).status, 204);
  assert.equal(calls[0][0], "BEGIN");
  assert.deepEqual(calls.find(([sql]) => sql.startsWith("INSERT INTO plan_tasks"))[1], [
    stageId,
    newTask.title,
    null,
    1,
    newTask.deadline,
    false,
  ]);
  assert.deepEqual(
    calls.slice(-2).map(([sql]) => sql),
    ["COMMIT", "RELEASE"],
  );
});

test("edits existing rows, deletes omitted tasks and recalculates progress", async () => {
  const calls = mockDatabase({ stages: [existingStage], tasks: [existingTask, removedTask] });
  assert.equal((await request(editedPlan)).status, 204);
  assert.deepEqual(calls.find(([sql]) => sql.startsWith("DELETE FROM plan_tasks"))[1], [
    [removedTaskId],
  ]);
  assert.deepEqual(calls.find(([sql]) => sql.startsWith("UPDATE plan_tasks"))[1], [
    "Готово",
    null,
    1,
    taskId,
  ]);
  assert.deepEqual(calls.find(([sql]) => sql.startsWith("UPDATE plan_stages"))[1], [
    "Новый заголовок",
    1,
    50,
    "in_progress",
    stageId,
  ]);
  assert.deepEqual(calls.find(([sql]) => sql.startsWith("UPDATE dreams"))[1], [50, dreamId]);
});

test("rolls back deletes and updates when a later insert fails", async () => {
  const calls = mockDatabase({
    stages: [existingStage],
    tasks: [existingTask, removedTask],
    failTaskInsert: true,
  });
  assert.equal((await request(editedPlan)).status, 500);
  assert.ok(calls.some(([sql]) => sql.startsWith("DELETE FROM plan_tasks")));
  assert.ok(calls.some(([sql]) => sql.startsWith("UPDATE plan_tasks")));
  assert.equal(
    calls.some(([sql]) => sql === "COMMIT"),
    false,
  );
  assert.deepEqual(
    calls.slice(-2).map(([sql]) => sql),
    ["ROLLBACK", "RELEASE"],
  );
});

test("rejects stale drafts and non-owners before writing", async () => {
  let calls = mockDatabase({ stages: [existingStage] });
  assert.equal((await request(newPlan)).status, 409);
  assert.equal(
    calls.some(([sql]) => sql.startsWith("DELETE")),
    false,
  );

  calls = mockDatabase({ ownsDream: false });
  assert.equal((await request(newPlan)).status, 404);
  assert.deepEqual(
    calls.slice(-2).map(([sql]) => sql),
    ["ROLLBACK", "RELEASE"],
  );
  assert.equal((await request(newPlan, false)).status, 401);
});
