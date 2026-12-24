import { PlanDraft, PlanDraftStage, PlanDraftTask } from "./types";
import { AppError } from "../../middleware/errorHandler";

const MAX_STAGES = 20;
const MAX_TASKS_PER_STAGE = 20;
const MAX_TOTAL_TASKS = 100;
const MAX_HABITS = 3;

export const planDraftSchema = {
  type: "object",
  properties: {
    stages: {
      type: "array",
      minItems: 1,
      maxItems: MAX_STAGES,
      items: {
        type: "object",
        properties: {
          title: { type: "string", minLength: 1, maxLength: 255 },
          tasks: {
            type: "array",
            minItems: 1,
            maxItems: MAX_TASKS_PER_STAGE,
            items: {
              type: "object",
              properties: {
                title: { type: "string", minLength: 1, maxLength: 255 },
                description: { type: "string", maxLength: 2000 },
                deadline: {
                  type: "string",
                  maxLength: 10,
                  description: "Дата YYYY-MM-DD или пустая строка, если срок неизвестен",
                },
              },
              required: ["title", "description", "deadline"],
              additionalProperties: false,
            },
          },
        },
        required: ["title", "tasks"],
        additionalProperties: false,
      },
    },
  },
  required: ["stages"],
  additionalProperties: false,
} as const;

export const planWithHabitsSchema = {
  ...planDraftSchema,
  properties: {
    ...planDraftSchema.properties,
    habits: {
      type: "array",
      minItems: 1,
      maxItems: MAX_HABITS,
      items: { type: "string", minLength: 1, maxLength: 255 },
    },
  },
  required: ["stages", "habits"],
} as const;

export const habitsOnlySchema = {
  type: "object",
  properties: { habits: planWithHabitsSchema.properties.habits },
  required: ["habits"],
  additionalProperties: false,
} as const;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const hasOnlyKeys = (value: Record<string, unknown>, keys: string[]) =>
  Object.keys(value).every((key) => keys.includes(key));

const parseTask = (value: unknown): PlanDraftTask => {
  if (!isRecord(value) || !hasOnlyKeys(value, ["title", "description", "deadline"])) {
    throw new AppError("Модель вернула задачу неверного формата", 502, "AI_INVALID_RESPONSE");
  }

  const title = typeof value.title === "string" ? value.title.trim() : "";
  const description =
    value.description === null || value.description === undefined
      ? null
      : typeof value.description === "string"
        ? value.description.trim()
        : undefined;
  const deadline =
    value.deadline === null || value.deadline === undefined
      ? null
      : typeof value.deadline === "string"
        ? value.deadline.trim()
        : undefined;

  if (
    !title ||
    title.length > 255 ||
    description === undefined ||
    (typeof description === "string" && description.length > 2000) ||
    deadline === undefined
  ) {
    throw new AppError("Модель вернула задачу неверного формата", 502, "AI_INVALID_RESPONSE");
  }

  const normalizedDeadline = deadline || null;
  if (normalizedDeadline) {
    const parsedDate = new Date(`${normalizedDeadline}T00:00:00.000Z`);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(normalizedDeadline) ||
      Number.isNaN(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== normalizedDeadline
    ) {
      throw new AppError("Модель вернула некорректную дату задачи", 502, "AI_INVALID_RESPONSE");
    }
  }

  return {
    title,
    description: description || null,
    deadline: normalizedDeadline,
  };
};

const parseStage = (value: unknown): PlanDraftStage => {
  if (!isRecord(value) || !hasOnlyKeys(value, ["title", "tasks"])) {
    throw new AppError("Модель вернула этап неверного формата", 502, "AI_INVALID_RESPONSE");
  }

  const title = typeof value.title === "string" ? value.title.trim() : "";
  if (
    !title ||
    title.length > 255 ||
    !Array.isArray(value.tasks) ||
    value.tasks.length === 0 ||
    value.tasks.length > MAX_TASKS_PER_STAGE
  ) {
    throw new AppError("Модель вернула этап неверного формата", 502, "AI_INVALID_RESPONSE");
  }

  return { title, tasks: value.tasks.map(parseTask) };
};

export const parsePlanDraft = (value: unknown, allowHabitsOnly = false): PlanDraft => {
  if (
    !isRecord(value) ||
    !hasOnlyKeys(value, ["stages", "habits"]) ||
    !Array.isArray(value.stages) ||
    (value.stages.length === 0 && (!allowHabitsOnly || value.habits === undefined)) ||
    value.stages.length > MAX_STAGES
  ) {
    throw new AppError("Модель вернула пустой или неверный план", 502, "AI_INVALID_RESPONSE");
  }

  const stages = value.stages.map(parseStage);
  const totalTasks = stages.reduce((total, stage) => total + stage.tasks.length, 0);
  if (totalTasks > MAX_TOTAL_TASKS) {
    throw new AppError("Модель вернула слишком большой план", 502, "AI_INVALID_RESPONSE");
  }

  if (value.habits === undefined) return { stages };
  if (!Array.isArray(value.habits) || !value.habits.length || value.habits.length > MAX_HABITS) {
    throw new AppError("Ожидалось от 1 до 3 привычек", 502, "AI_INVALID_RESPONSE");
  }
  const habits = new Map<string, string>();
  for (const item of value.habits) {
    const title = typeof item === "string" ? item.trim().replace(/\s+/g, " ") : "";
    if (!title || title.length > 255) {
      throw new AppError("Некорректное название привычки", 502, "AI_INVALID_RESPONSE");
    }
    habits.set(title.toLowerCase(), title);
  }
  return { stages, habits: [...habits.values()] };
};
