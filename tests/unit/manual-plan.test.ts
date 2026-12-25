import { afterEach, describe, expect, it, jest } from "@jest/globals";

jest.mock("../../server/src/models/database", () => ({
  __esModule: true,
  default: { connect: jest.fn() },
}));

import pool from "../../server/src/models/database";
import { saveManualPlan } from "../../server/src/services/manualPlan";

const dreamId = "00000000-0000-4000-8000-000000000001";
const userId = "00000000-0000-4000-8000-000000000002";
const stageId = "00000000-0000-4000-8000-000000000003";
const draft = {
  baseline: [],
  stages: [{ title: "Этап", tasks: [{ title: "Задача", deadline: "2026-12-20" }] }],
};

const mockPoolConnect = jest.mocked(pool.connect);
type ConnectResult = Parameters<typeof mockPoolConnect.mockResolvedValue>[0];
const mockClient = ({
  existingStages = [],
  existingTasks = [],
  taskError,
}: {
  existingStages?: Array<Record<string, unknown>>;
  existingTasks?: Array<Record<string, unknown>>;
  taskError?: Error;
} = {}) => {
  const client = {
    query: jest.fn(async (sql: string, _values?: unknown[]) => {
      const statement = sql.trim();
      if (statement.startsWith("SELECT id FROM dreams")) return { rows: [{ id: dreamId }] };
      if (statement.includes("FROM plan_stages") && statement.startsWith("SELECT")) {
        return { rows: existingStages };
      }
      if (statement.includes("FROM plan_tasks") && statement.startsWith("SELECT")) {
        return { rows: existingTasks };
      }
      if (statement.startsWith("INSERT INTO plan_stages")) return { rows: [{ id: stageId }] };
      if (statement.startsWith("INSERT INTO plan_tasks") && taskError) throw taskError;
      if (
        ["BEGIN", "COMMIT", "ROLLBACK"].includes(statement) ||
        [
          "INSERT INTO plan_tasks",
          "UPDATE plan_tasks",
          "UPDATE plan_stages",
          "UPDATE dreams",
          "DELETE FROM plan_tasks",
          "DELETE FROM plan_stages",
        ].some((prefix) => statement.startsWith(prefix))
      )
        return { rows: [] };
      throw new Error(`Unexpected SQL statement: ${statement}`);
    }),
    release: jest.fn(),
  };
  mockPoolConnect.mockResolvedValue(client as unknown as ConnectResult);
  return client;
};

afterEach(() => {
  mockPoolConnect.mockReset();
});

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

  it("сохраняет выполненную задачу при ручном редактировании и пересчитывает прогресс", async () => {
    const taskId = "00000000-0000-4000-8000-000000000004";
    const stage = { id: stageId, updated_at: "2026-12-01" };
    const task = { id: taskId, stage_id: stageId, is_completed: true, updated_at: "2026-12-02" };
    const client = mockClient({ existingStages: [stage], existingTasks: [task] });
    await saveManualPlan(dreamId, userId, {
      baseline: [
        { id: stageId, updated_at: stage.updated_at },
        { id: taskId, updated_at: task.updated_at },
      ],
      stages: [
        {
          id: stageId,
          title: "Обновлённый этап",
          tasks: [{ id: taskId, title: "Готовая задача" }, { title: "Новая задача" }],
        },
      ],
    });
    expect(client.query).toHaveBeenCalledWith(
      expect.stringContaining("UPDATE plan_tasks SET title"),
      ["Готовая задача", null, 1, taskId],
    );
    expect(client.query).toHaveBeenCalledWith(expect.stringContaining("INSERT INTO plan_tasks"), [
      stageId,
      "Новая задача",
      null,
      2,
      undefined,
      false,
    ]);
    expect(client.query).toHaveBeenCalledWith(
      expect.stringContaining("UPDATE plan_stages SET title"),
      ["Обновлённый этап", 1, 50, "in_progress", stageId],
    );
    expect(client.query).toHaveBeenCalledWith(
      expect.stringContaining("UPDATE dreams SET progress"),
      [50, dreamId],
    );
    expect(client.query).toHaveBeenLastCalledWith("COMMIT");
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

  it("отклоняет невозможную дату до подключения к базе данных", async () => {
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
