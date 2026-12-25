import { beforeEach, describe, expect, it, jest } from "@jest/globals";

jest.mock("../../server/src/models/database", () => ({
  __esModule: true,
  default: { connect: jest.fn() },
}));

import pool from "../../server/src/models/database";
import { PlanTaskModel } from "../../server/src/models/PlanTask";

const userId = "00000000-0000-4000-8000-000000000401";
const dreamId = "00000000-0000-4000-8000-000000000402";
const stageId = "00000000-0000-4000-8000-000000000403";
const taskId = "00000000-0000-4000-8000-000000000404";
const mockPoolConnect = jest.mocked(pool.connect);
type ConnectResult = Parameters<typeof mockPoolConnect.mockResolvedValue>[0];

function mockTransaction({ completed = true, taskExists = true, stageUpdated = true } = {}) {
  const task = { id: taskId, stage_id: stageId, is_completed: completed };
  const client = {
    release: jest.fn(),
    query: jest.fn(async (sql: string, _values?: unknown[]) => {
      if (["BEGIN", "COMMIT", "ROLLBACK"].includes(sql)) return { rows: [] };
      if (sql.includes("SELECT pt.stage_id, ps.dream_id"))
        return { rows: taskExists ? [{ stage_id: stageId, dream_id: dreamId }] : [] };
      if (sql.includes("UPDATE plan_tasks pt")) return { rows: [task] };
      if (sql.includes("UPDATE plan_stages ps"))
        return { rows: stageUpdated ? [{ dream_id: dreamId }] : [] };
      if (sql.includes("UPDATE dreams d")) return { rows: [] };
      throw new Error(`Unexpected SQL statement: ${sql}`);
    }),
  };
  mockPoolConnect.mockResolvedValue(client as unknown as ConnectResult);
  return { client, task };
}

describe("Прогресс по задачам плана", () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  it.each([
    ["отмечает задачу выполненной", true],
    ["снимает отметку о выполнении задачи", false],
  ] as const)(
    "%s и пересчитывает прогресс этапа и мечты в одной транзакции",
    async (_, completed) => {
      const { client, task } = mockTransaction({ completed });
      await expect(
        PlanTaskModel.updateById(taskId, userId, { is_completed: completed }),
      ).resolves.toEqual(task);
      expect(client.query).toHaveBeenNthCalledWith(1, "BEGIN");
      expect(client.query).toHaveBeenNthCalledWith(2, expect.stringContaining("d.user_id = $2"), [
        taskId,
        userId,
      ]);
      expect(client.query).toHaveBeenNthCalledWith(
        3,
        expect.stringContaining("AND d.user_id = $3"),
        [completed, taskId, userId],
      );
      expect(client.query).toHaveBeenNthCalledWith(
        4,
        expect.stringContaining("UPDATE plan_stages ps"),
        [stageId],
      );
      expect(client.query).toHaveBeenNthCalledWith(5, expect.stringContaining("UPDATE dreams d"), [
        dreamId,
        userId,
      ]);
      expect(client.query).toHaveBeenLastCalledWith("COMMIT");
      expect(client.release).toHaveBeenCalledTimes(1);
    },
  );

  it("не изменяет чужую или отсутствующую задачу", async () => {
    const { client } = mockTransaction({ taskExists: false });
    await expect(
      PlanTaskModel.updateById(taskId, userId, { is_completed: true }),
    ).resolves.toBeUndefined();
    expect(client.query).toHaveBeenCalledTimes(3);
    expect(client.query).not.toHaveBeenCalledWith(
      expect.stringContaining("UPDATE plan_tasks"),
      expect.anything(),
    );
    expect(client.query).toHaveBeenLastCalledWith("COMMIT");
    expect(client.release).toHaveBeenCalledTimes(1);
  });

  it("откатывает изменение задачи, если обновить прогресс этапа не удалось", async () => {
    const { client } = mockTransaction({ stageUpdated: false });
    await expect(PlanTaskModel.updateById(taskId, userId, { is_completed: true })).rejects.toThrow(
      "Не удалось обновить прогресс этапа задачи",
    );
    expect(client.query).toHaveBeenLastCalledWith("ROLLBACK");
    expect(client.query).not.toHaveBeenCalledWith("COMMIT");
    expect(client.query).not.toHaveBeenCalledWith(
      expect.stringContaining("UPDATE dreams d"),
      expect.anything(),
    );
    expect(client.release).toHaveBeenCalledTimes(1);
  });
});
