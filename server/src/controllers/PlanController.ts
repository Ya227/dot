import { NextFunction, Response } from "express";

import { AuthRequest } from "../middleware/auth";
import { PlanStageModel, PlanTaskModel, DreamModel } from "../models";
import { changePlan } from "../models/planProgress";
import { saveManualPlan } from "../services/manualPlan";

const isValidStageTitle = (title: unknown): title is string => {
  if (typeof title !== "string") return false;
  const length = title.trim().length;
  return length > 0 && length <= 255;
};

export class PlanController {
  static async save(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      await saveManualPlan(req.params.dreamId as string, req.user!.id, req.body);
      res.sendStatus(204);
    } catch (error) {
      next(error);
    }
  }

  // --- ЭТАПЫ (STAGES) ---

  static async createStage(req: AuthRequest, res: Response) {
    try {
      const dreamId = req.params.dreamId as string;
      // Проверяем, что мечта принадлежит пользователю
      const dream = await DreamModel.findByIdForUser(dreamId, req.user!.id);
      if (!dream) {
        res.status(404).json({ message: "Мечта не найдена" });
        return;
      }

      const { title, stage_order } = req.body ?? {};
      if (!isValidStageTitle(title)) {
        res.status(400).json({ message: "Укажите название этапа от 1 до 255 символов" });
        return;
      }
      const stage = await PlanStageModel.create(dreamId, title.trim(), stage_order || 1);
      res.status(201).json(stage);
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Ошибка при создании этапа" });
    }
  }

  static async updateStage(req: AuthRequest, res: Response) {
    try {
      const stageId = req.params.id as string;
      const { title, status, progress } = req.body ?? {};
      if (progress !== undefined || status !== undefined || !isValidStageTitle(title)) {
        res.status(400).json({
          message:
            "Укажите название этапа до 255 символов. Статус и прогресс рассчитываются по задачам",
        });
        return;
      }
      const updated = await PlanStageModel.updateById(stageId, req.user!.id, {
        title: title.trim(),
      });

      if (!updated) {
        res.status(404).json({ message: "Этап не найден" });
        return;
      }
      res.status(200).json(updated);
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Ошибка при обновлении этапа" });
    }
  }

  static async deleteStage(req: AuthRequest, res: Response) {
    try {
      const stageId = req.params.id as string;
      const deleted = await PlanStageModel.deleteById(stageId, req.user!.id);
      if (!deleted) {
        res.status(404).json({ message: "Этап не найден" });
        return;
      }
      res.status(204).send();
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Ошибка при удалении этапа" });
    }
  }

  // --- ЗАДАЧИ (TASKS) ---

  static async createTask(req: AuthRequest, res: Response) {
    try {
      const stageId = req.params.stageId as string;
      const { title, description, deadline, task_order, is_ai_generated } = req.body;

      const task = await changePlan("stage", stageId, req.user!.id, (client) =>
        PlanTaskModel.create(
          stageId,
          title,
          description || null,
          task_order,
          deadline,
          is_ai_generated || false,
          client,
        ),
      );
      if (!task) {
        res.status(404).json({ message: "Этап не найден" });
        return;
      }
      res.status(201).json(task);
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Ошибка при создании задачи" });
    }
  }

  static async updateTask(req: AuthRequest, res: Response) {
    try {
      const taskId = req.params.id as string;
      if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
        res.status(400).json({ message: "Укажите поля задачи" });
        return;
      }
      const allowed = ["title", "description", "deadline", "is_completed", "task_order"];
      const data: Record<string, unknown> = {};
      for (const field of allowed) {
        if (Object.prototype.hasOwnProperty.call(req.body, field)) data[field] = req.body[field];
      }
      if (Object.keys(data).length === 0) {
        res.status(400).json({ message: "Не указаны поля для обновления задачи" });
        return;
      }
      if (
        Object.prototype.hasOwnProperty.call(data, "is_completed") &&
        typeof data.is_completed !== "boolean"
      ) {
        res.status(400).json({ message: "is_completed должно быть boolean" });
        return;
      }
      const updated = await PlanTaskModel.updateById(taskId, req.user!.id, data);
      if (!updated) {
        res.status(404).json({ message: "Задача не найдена" });
        return;
      }
      res.status(200).json(updated);
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Ошибка при обновлении задачи" });
    }
  }

  static async deleteTask(req: AuthRequest, res: Response) {
    try {
      const taskId = req.params.id as string;
      const deleted = await PlanTaskModel.deleteById(taskId, req.user!.id);
      if (!deleted) {
        res.status(404).json({ message: "Задача не найдена" });
        return;
      }
      res.status(204).send();
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Ошибка при удалении задачи" });
    }
  }
}
