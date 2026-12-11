const { afterEach, describe, expect, it } = require("@jest/globals");

jest.mock("../../server/src/models/database", () => ({
  __esModule: true,
  default: { connect: jest.fn() },
}));

const pool = require("../../server/src/models/database").default;
const { saveManualPlan } = require("../../server/src/services/manualPlan");

const dreamId = "00000000-0000-4000-8000-000000000001";
const userId = "00000000-0000-4000-8000-000000000002";
const stageId = "00000000-0000-4000-8000-000000000003";
const draft = {
  baseline: [],
  stages: [{ title: "Этап", tasks: [{ title: "Задача", deadline: "2026-12-20" }] }],
};

const mockClient = ({ existingStages = [], taskError } = {}) => {
  const client = {
    query: jest.fn(async (sql) => {
      const statement = sql.trim();
      if (statement.startsWith("SELECT id FROM dreams")) return { rows: [{ id: dreamId }] };
      if (statement.includes("FROM plan_stages") && statement.startsWith("SELECT")) {
        return { rows: existingStages };
      }
      if (statement.startsWith("INSERT INTO plan_stages")) return { rows: [{ id: stageId }] };
      if (statement.startsWith("INSERT INTO plan_tasks") && taskError) throw taskError;
      return { rows: [] };
    }),
    release: jest.fn(),
  };
  pool.connect.mockResolvedValue(client);
  return client;
};

afterEach(() => pool.connect.mockReset());

describe("Ручное сохранение плана", () => {
  it("сохраняет этап и задачу в одной транзакции", async () => {
    const client = mockClient();

    await saveManualPlan(dreamId, userId, draft);

    expect(client.query).toHaveBeenNthCalledWith(1, "BEGIN");
    expect(client.query).toHaveBeenCalledWith(expect.stringContaining("FOR UPDATE"), [
      dreamId,
      userId,
    ]);
    expect(client.query).toHaveBeenCalledWith(expect.stringContaining("INSERT INTO plan_tasks"), [
      stageId,
      "Задача",
      null,
      1,
      "2026-12-20",
      false,
    ]);
    expect(client.query).toHaveBeenLastCalledWith("COMMIT");
    expect(client.release).toHaveBeenCalledTimes(1);
  });

  it("откатывает транзакцию, если запись задачи после создания этапа завершилась ошибкой", async () => {
    const taskError = new Error("Не удалось записать задачу");
    const client = mockClient({ taskError });

    await expect(saveManualPlan(dreamId, userId, draft)).rejects.toBe(taskError);

    expect(client.query).toHaveBeenCalledWith(expect.stringContaining("INSERT INTO plan_stages"), [
      dreamId,
      "Этап",
      1,
    ]);
    expect(client.query).not.toHaveBeenCalledWith("COMMIT");
    expect(client.query).toHaveBeenLastCalledWith("ROLLBACK");
    expect(client.release).toHaveBeenCalledWith(false);
  });

  it("отклоняет устаревший черновик до записи", async () => {
    const client = mockClient({ existingStages: [{ id: stageId, updated_at: null }] });

    await expect(saveManualPlan(dreamId, userId, draft)).rejects.toMatchObject({ statusCode: 409 });

    expect(client.query).toHaveBeenLastCalledWith("ROLLBACK");
    expect(client.query).not.toHaveBeenCalledWith(
      expect.stringContaining("INSERT"),
      expect.anything(),
    );
    expect(client.query).not.toHaveBeenCalledWith(
      expect.stringContaining("DELETE"),
      expect.anything(),
    );
  });

  it("отклоняет невозможную дату до подключения к БД", async () => {
    const invalidDraft = {
      ...draft,
      stages: [{ title: "Этап", tasks: [{ title: "Задача", deadline: "2026-02-30" }] }],
    };

    await expect(saveManualPlan(dreamId, userId, invalidDraft)).rejects.toMatchObject({
      statusCode: 400,
    });
    expect(pool.connect).not.toHaveBeenCalled();
  });
});
