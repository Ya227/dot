import { PlanDraft, PlanDraftStage, PlanDraftTask } from "./types";
import { AppError } from "../../middleware/errorHandler";

export const planDraftSchema = {
  type: "object",
  properties: {
    stages: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string", minLength: 1, maxLength: 255 },
          tasks: {
            type: "array",
            items: {
              type: "object",
              properties: {
                title: { type: "string", minLength: 1, maxLength: 255 },
                description: { type: "string", maxLength: 2000 },
                deadline: {
                  type: "string",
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

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const parseTask = (value: unknown): PlanDraftTask => {
  if (!isRecord(value)) {
    throw new AppError("Модель вернула задачу неверного формата", 502, "AI_INVALID_RESPONSE");
  }

  const title = typeof value.title === "string" ? value.title.trim() : "";
  const description = typeof value.description === "string" ? value.description.trim() : undefined;
  const deadline = typeof value.deadline === "string" ? value.deadline.trim() : undefined;

  if (
    !title ||
    title.length > 255 ||
    description === undefined ||
    description.length > 2000 ||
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
  if (!isRecord(value)) {
    throw new AppError("Модель вернула этап неверного формата", 502, "AI_INVALID_RESPONSE");
  }

  const title = typeof value.title === "string" ? value.title.trim() : "";
  if (!title || title.length > 255 || !Array.isArray(value.tasks) || value.tasks.length === 0) {
    throw new AppError("Модель вернула этап неверного формата", 502, "AI_INVALID_RESPONSE");
  }

  return { title, tasks: value.tasks.map(parseTask) };
};

export const parsePlanDraft = (value: unknown): PlanDraft => {
  if (!isRecord(value) || !Array.isArray(value.stages) || value.stages.length === 0) {
    throw new AppError("Модель вернула пустой или неверный план", 502, "AI_INVALID_RESPONSE");
  }

  return { stages: value.stages.map(parseStage) };
};
