import { Response } from "express";

import { AuthRequest } from "../middleware/auth";
import { DreamModel } from "../models";
import { isValidCalendarDate } from "../utils/validation";

const DREAM_STATUSES = ["not_started", "active", "completed"] as const;

function validateDream(body: Record<string, unknown>, creating: boolean): string | undefined {
  if (creating || "title" in body) {
    if (typeof body.title !== "string" || !body.title.trim()) return "Название мечты обязательно";
    if (body.title.trim().length > 255) return "Название мечты не должно превышать 255 символов";
  }
  if ("target_date" in body && body.target_date !== null) {
    if (!isValidCalendarDate(body.target_date)) {
      return "Укажите существующую дату в формате ГГГГ-ММ-ДД";
    }
  }
  for (const field of ["description", "image_url"]) {
    if (field in body && body[field] !== null && typeof body[field] !== "string") {
      return field === "description" ? "Некорректное описание" : "Некорректное изображение";
    }
  }
  if ("plan_status" in body) return "Статус плана нельзя изменить через форму мечты";
  if (creating && ("progress" in body || "dream_status" in body)) {
    return "При создании статус и прогресс задаются автоматически";
  }
  if (
    "progress" in body &&
    (typeof body.progress !== "number" ||
      !Number.isInteger(body.progress) ||
      body.progress < 0 ||
      body.progress > 100)
  ) {
    return "Прогресс должен быть целым числом от 0 до 100";
  }
  if ("dream_status" in body && !DREAM_STATUSES.some((status) => status === body.dream_status)) {
    return "Некорректный статус мечты";
  }
}

export class DreamController {
  // Список мечт для карточек дашборда
  static async getDreams(req: AuthRequest, res: Response) {
    try {
      const dreams = await DreamModel.findByUserId(req.user!.id);
      res.status(200).json(dreams);
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Ошибка при получении мечт" });
    }
  }

  // Одна мечта + встроенный план (этапы и задачи)
  static async getDreamById(req: AuthRequest, res: Response) {
    try {
      const dreamID = req.params.id as string;
      const dream = await DreamModel.findByIdWithPlanForUser(dreamID, req.user!.id);
      if (!dream) {
        res.status(404).json({ message: "Мечта не найдена" });
        return;
      }

      res.status(200).json(dream);
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Ошибка при получении мечты" });
    }
  }

  static async createDream(req: AuthRequest, res: Response) {
    try {
      if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
        res.status(400).json({ message: "Тело запроса должно быть JSON-объектом" });
        return;
      }
      const message = validateDream(req.body, true);
      if (message) {
        res.status(400).json({ message });
        return;
      }
      const { title, description, target_date, image_url } = req.body;
      const dream = await DreamModel.create(
        req.user!.id,
        title.trim(),
        description,
        target_date,
        image_url,
      );
      res.status(201).json(dream);
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Ошибка при создании мечты" });
    }
  }

  static async updateDream(req: AuthRequest, res: Response) {
    try {
      const dreamID = req.params.id as string;
      if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
        res.status(400).json({ message: "Тело запроса должно быть JSON-объектом" });
        return;
      }
      const fields = [
        "title",
        "description",
        "image_url",
        "target_date",
        "dream_status",
        "plan_status",
        "progress",
      ];
      if (!fields.some((field) => Object.prototype.hasOwnProperty.call(req.body, field))) {
        res.status(400).json({ message: "Не указаны поля для обновления мечты" });
        return;
      }
      const message = validateDream(req.body, false);
      if (message) {
        res.status(400).json({ message });
        return;
      }
      if ("progress" in req.body) {
        const dream = await DreamModel.findByIdWithPlanForUser(dreamID, req.user!.id);
        if (dream?.stages.length) {
          res.status(400).json({ message: "Прогресс мечты с планом рассчитывается по задачам" });
          return;
        }
      }
      const update = { ...req.body };
      if (typeof update.title === "string") {
        update.title = update.title.trim();
      }
      const updated = await DreamModel.updateById(dreamID, req.user!.id, update);
      if (!updated) {
        res.status(404).json({ message: "Мечта не найдена" });
        return;
      }
      res.status(200).json(updated);
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Ошибка при обновлении мечты" });
    }
  }

  static async deleteDream(req: AuthRequest, res: Response) {
    try {
      const dreamID = req.params.id as string;
      const deleted = await DreamModel.deleteById(dreamID, req.user!.id);
      if (!deleted) {
        res.status(404).json({ message: "Мечта не найдена" });
        return;
      }
      res.status(204).send();
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Ошибка при удалении мечты" });
    }
  }
}
