import { AppError } from "../middleware/errorHandler";
import { PlanStageModel, PlanTaskModel } from "../models";
import pool from "../models/database";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface PlanRow {
  id: string;
  updated_at: string | null;
}

interface TaskRow extends PlanRow {
  stage_id: string;
  is_completed: boolean;
}

const invalidPlan = () => new AppError("Проверьте названия, даты и состав плана.", 400);
const planConflict = () =>
  new AppError("План изменился. Откройте форму заново, чтобы увидеть актуальную версию.", 409);

const readRecord = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw invalidPlan();
  return value as Record<string, unknown>;
};

const readId = (value: unknown): string => {
  if (typeof value !== "string" || !UUID.test(value)) throw invalidPlan();
  return value.toLowerCase();
};

const readTitle = (value: unknown, field: string): string => {
  const title = typeof value === "string" ? value.trim() : "";
  if (!title) throw new AppError(`${field} не может быть пустым.`, 400);
  if (title.length > 255 || title.includes("\0")) throw invalidPlan();
  return title;
};

const readDeadline = (value: unknown): string | undefined => {
  if (value === "" || value === null || value === undefined) return undefined;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) {
    throw invalidPlan();
  }
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw invalidPlan();
  }
  return value;
};

const readPlan = (body: unknown) => {
  const { stages, baseline } = readRecord(body);
  if (!Array.isArray(stages) || !Array.isArray(baseline)) throw invalidPlan();

  const versions = new Map<string, string | null>();
  for (const entry of baseline) {
    const { id, updated_at } = readRecord(entry);
    if (updated_at !== null && typeof updated_at !== "string") throw invalidPlan();
    const rowId = readId(id);
    if (versions.has(rowId)) throw invalidPlan();
    versions.set(rowId, typeof updated_at === "string" ? updated_at : null);
  }

  const seenIds = new Set<string>();
  const readExistingId = (value: unknown) => {
    if (value === undefined) return undefined;
    const id = readId(value);
    if (seenIds.has(id) || !versions.has(id)) throw invalidPlan();
    seenIds.add(id);
    return id;
  };

  if (!stages.length) throw new AppError("Добавьте хотя бы один этап в план.", 400);
  const draft = stages.map((value: unknown, index: number) => {
    const stage = readRecord(value);
    const title = readTitle(stage.title, `Этап ${index + 1}. Название этапа`);
    if (!Array.isArray(stage.tasks) || !stage.tasks.length) {
      throw new AppError(`Добавьте хотя бы одну задачу в этап ${index + 1}.`, 400);
    }
    return {
      id: readExistingId(stage.id),
      title,
      tasks: stage.tasks.map((value: unknown) => {
        const task = readRecord(value);
        return {
          id: readExistingId(task.id),
          title: readTitle(task.title, `Этап ${index + 1}. Название задачи`),
          deadline: readDeadline(task.deadline),
        };
      }),
    };
  });
  return { draft, versions };
};

export const saveManualPlan = async (dreamId: string, userId: string, body: unknown) => {
  const { draft, versions } = readPlan(body);
  const id = readId(dreamId);
  const client = await pool.connect();
  let transactionStarted = false;
  let discardClient = false;
  try {
    await client.query("BEGIN");
    transactionStarted = true;
    const dream = await client.query(
      "SELECT id FROM dreams WHERE id = $1 AND user_id = $2 FOR UPDATE",
      [id, userId],
    );
    if (!dream.rows.length) throw new AppError("Мечта не найдена", 404);

    const { rows: stages } = await client.query<PlanRow>(
      `SELECT id, to_jsonb(updated_at) AS updated_at FROM plan_stages
       WHERE dream_id = $1 FOR UPDATE`,
      [id],
    );
    const { rows: tasks } = await client.query<TaskRow>(
      `SELECT id, stage_id, is_completed, to_jsonb(updated_at) AS updated_at FROM plan_tasks
       WHERE stage_id = ANY($1::uuid[]) FOR UPDATE`,
      [stages.map((stage) => stage.id)],
    );
    const currentRows = [...stages, ...tasks];
    if (
      currentRows.length !== versions.size ||
      currentRows.some((row) => versions.get(row.id) !== row.updated_at)
    ) {
      throw planConflict();
    }

    const stageIds = new Set(stages.map((stage) => stage.id));
    const tasksById = new Map(tasks.map((task) => [task.id, task]));
    const keptStages = new Set(draft.map((stage) => stage.id));
    const keptTasks = new Set(draft.flatMap((stage) => stage.tasks.map((task) => task.id)));
    for (const stage of draft) {
      if (
        (stage.id && !stageIds.has(stage.id)) ||
        stage.tasks.some((task) => task.id && tasksById.get(task.id)?.stage_id !== stage.id)
      ) {
        throw invalidPlan();
      }
    }

    await client.query("DELETE FROM plan_tasks WHERE id = ANY($1::uuid[])", [
      tasks
        .filter((task) => !keptTasks.has(task.id) && keptStages.has(task.stage_id))
        .map((task) => task.id),
    ]);
    await client.query("DELETE FROM plan_stages WHERE id = ANY($1::uuid[])", [
      stages.filter((stage) => !keptStages.has(stage.id)).map((stage) => stage.id),
    ]);

    let totalCompleted = 0;
    let totalTasks = 0;
    for (const [stageIndex, stage] of draft.entries()) {
      const stageOrder = stageIndex + 1;
      const stageId =
        stage.id ?? (await PlanStageModel.create(id, stage.title, stageOrder, client)).id;
      let completed = 0;
      for (const [taskIndex, task] of stage.tasks.entries()) {
        const taskOrder = taskIndex + 1;
        if (task.id) {
          await client.query(
            `UPDATE plan_tasks SET title = $1, deadline = $2, task_order = $3,
               updated_at = CURRENT_TIMESTAMP WHERE id = $4`,
            [task.title, task.deadline ?? null, taskOrder, task.id],
          );
          if (tasksById.get(task.id)?.is_completed) completed++;
        } else {
          await PlanTaskModel.create(
            stageId,
            task.title,
            null,
            taskOrder,
            task.deadline,
            false,
            client,
          );
        }
      }

      const taskCount = stage.tasks.length;
      const progress = taskCount ? Math.round((100 * completed) / taskCount) : 0;
      const status =
        completed === 0 ? "pending" : completed === taskCount ? "completed" : "in_progress";
      await client.query(
        `UPDATE plan_stages SET title = $1, stage_order = $2, progress = $3, status = $4,
           updated_at = CURRENT_TIMESTAMP WHERE id = $5`,
        [stage.title, stageOrder, progress, status, stageId],
      );
      totalCompleted += completed;
      totalTasks += taskCount;
    }

    const progress = totalTasks ? Math.round((100 * totalCompleted) / totalTasks) : 0;
    await client.query(
      "UPDATE dreams SET progress = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2",
      [progress, id],
    );
    await client.query("COMMIT");
    transactionStarted = false;
  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        discardClient = true;
        console.error("Не удалось откатить сохранение плана:", rollbackError);
      }
    }
    throw error;
  } finally {
    client.release(discardClient);
  }
};
