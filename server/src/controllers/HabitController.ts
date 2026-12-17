import { Response } from "express";

import { AuthRequest } from "../middleware/auth";
import { DreamModel, HabitCompletionModel, HabitModel } from "../models";

const isValidCalendarDate = (value: unknown): value is string => {
  if (typeof value !== "string") {
    return false;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1 || month < 1 || month > 12) {
    return false;
  }

  const isLeapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, isLeapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day >= 1 && day <= daysInMonth[month - 1];
};

const isValidUuid = (value: unknown): value is string =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

const getTimeZone = (value: unknown): string | undefined => {
  if (value === undefined) return "Europe/Moscow";
  if (typeof value !== "string" || !/^(UTC|[A-Za-z_]+\/[A-Za-z0-9_+\-/]+)$/.test(value)) {
    return undefined;
  }
  try {
    return new Intl.DateTimeFormat("en", { timeZone: value }).resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
};

const getDateRange = (from: unknown, to: unknown): { from: string; to: string } | undefined => {
  if (!isValidCalendarDate(from) || !isValidCalendarDate(to) || from > to) {
    return undefined;
  }
  const days = (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1;
  if (days > 366) return undefined;
  return { from, to };
};

export class HabitController {
  static async getHabitCompletions(req: AuthRequest, res: Response) {
    try {
      const range = getDateRange(req.query.from, req.query.to);
      if (!range) {
        res.status(400).json({
          message: "Укажите from и to в формате YYYY-MM-DD, максимум 366 дней включительно",
        });
        return;
      }

      const habits = await HabitCompletionModel.getCompletionSummary(
        req.user!.id,
        range.from,
        range.to,
      );
      res.status(200).json({ ...range, habits });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Ошибка при получении отметок привычек" });
    }
  }

  static async getHabitActivity(req: AuthRequest, res: Response) {
    try {
      const range = getDateRange(req.query.from, req.query.to);
      if (!range) {
        res.status(400).json({
          message: "Укажите from и to в формате YYYY-MM-DD, максимум 366 дней включительно",
        });
        return;
      }

      const timeZone = getTimeZone(req.query.timeZone);
      if (!timeZone) {
        res.status(400).json({ message: "Некорректный часовой пояс timeZone" });
        return;
      }
      const activity = await HabitCompletionModel.getDailyActivity(
        req.user!.id,
        range.from,
        range.to,
        timeZone,
      );
      res.status(200).json({ ...range, daily_activity: activity });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Ошибка при получении активности привычек" });
    }
  }

  static async createHabitCompletion(req: AuthRequest, res: Response) {
    try {
      if (!isValidUuid(req.params.id)) {
        res.status(400).json({ message: "Некорректный идентификатор привычки" });
        return;
      }
      if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
        res.status(400).json({ message: "Тело запроса должно быть JSON-объектом" });
        return;
      }
      if (!isValidCalendarDate(req.body.completed_on)) {
        res.status(400).json({ message: "Дата должна быть корректной датой в формате YYYY-MM-DD" });
        return;
      }

      const timeZone = getTimeZone(req.query.timeZone);
      if (!timeZone) {
        res.status(400).json({ message: "Некорректный часовой пояс timeZone" });
        return;
      }
      const completion = await HabitCompletionModel.markCompleted(
        req.params.id as string,
        req.user!.id,
        req.body.completed_on,
        timeZone,
      );
      if (completion === "inactive") {
        res.status(400).json({ message: "Нельзя отметить неактивную привычку" });
        return;
      }
      if (completion === "invalid_date") {
        res.status(400).json({ message: "Выберите день активности привычки не позднее сегодня" });
        return;
      }
      if (!completion) {
        res.status(404).json({ message: "Привычка не найдена" });
        return;
      }
      res.status(200).json(completion);
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Ошибка при отметке выполнения привычки" });
    }
  }

  static async deleteHabitCompletion(req: AuthRequest, res: Response) {
    try {
      const habitId = req.params.id as string;
      const completedOn = req.params.date as string;
      if (!isValidUuid(habitId)) {
        res.status(400).json({ message: "Некорректный идентификатор привычки" });
        return;
      }
      if (!isValidCalendarDate(completedOn)) {
        res.status(400).json({ message: "Дата должна быть корректной датой в формате YYYY-MM-DD" });
        return;
      }

      if (!(await HabitModel.findByIdForUser(habitId, req.user!.id))) {
        res.status(404).json({ message: "Привычка не найдена" });
        return;
      }
      await HabitCompletionModel.removeCompletion(habitId, req.user!.id, completedOn);
      res.status(204).send();
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Ошибка при снятии отметки выполнения привычки" });
    }
  }

  static async getHabits(req: AuthRequest, res: Response) {
    try {
      const habits = await HabitModel.findByUserId(req.user!.id);
      res.status(200).json(habits);
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Ошибка при получении привычек" });
    }
  }

  static async getHabitById(req: AuthRequest, res: Response) {
    try {
      if (!isValidUuid(req.params.id)) {
        res.status(400).json({ message: "Некорректный идентификатор привычки" });
        return;
      }
      const habit = await HabitModel.findByIdForUser(req.params.id as string, req.user!.id);
      if (!habit) {
        res.status(404).json({ message: "Привычка не найдена" });
        return;
      }
      res.status(200).json(habit);
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Ошибка при получении привычки" });
    }
  }

  static async createHabit(req: AuthRequest, res: Response) {
    try {
      if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
        res.status(400).json({ message: "Тело запроса должно быть JSON-объектом" });
        return;
      }
      const { title, description, frequency, dream_id } = req.body;
      if (typeof title !== "string" || !title.trim()) {
        res.status(400).json({ message: "Название привычки обязательно" });
        return;
      }
      if (description !== undefined && description !== null && typeof description !== "string") {
        res.status(400).json({ message: "Описание должно быть строкой или null" });
        return;
      }
      if (frequency !== undefined && frequency !== "daily") {
        res.status(400).json({ message: "Поддерживается только ежедневная частота (daily)" });
        return;
      }
      if (dream_id !== undefined && dream_id !== null && !isValidUuid(dream_id)) {
        res.status(400).json({ message: "Некорректный идентификатор мечты" });
        return;
      }
      if (
        typeof dream_id === "string" &&
        !(await DreamModel.findByIdForUser(dream_id, req.user!.id))
      ) {
        res.status(404).json({ message: "Мечта не найдена" });
        return;
      }

      const habit = await HabitModel.create(
        req.user!.id,
        title.trim(),
        frequency || "daily",
        dream_id || null,
        description ?? null,
      );
      if (!habit) {
        res.status(404).json({ message: "Мечта не найдена" });
        return;
      }
      res.status(201).json(habit);
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Ошибка при создании привычки" });
    }
  }

  static async updateHabit(req: AuthRequest, res: Response) {
    try {
      if (!isValidUuid(req.params.id)) {
        res.status(400).json({ message: "Некорректный идентификатор привычки" });
        return;
      }
      if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
        res.status(400).json({ message: "Тело запроса должно быть JSON-объектом" });
        return;
      }
      const fields = ["title", "description", "frequency", "is_active", "dream_id"];
      if (!fields.some((field) => Object.prototype.hasOwnProperty.call(req.body, field))) {
        res.status(400).json({ message: "Не указаны поля для обновления привычки" });
        return;
      }
      if (
        Object.prototype.hasOwnProperty.call(req.body, "title") &&
        (typeof req.body.title !== "string" || !req.body.title.trim())
      ) {
        res.status(400).json({ message: "Название привычки не может быть пустым" });
        return;
      }
      if (
        Object.prototype.hasOwnProperty.call(req.body, "description") &&
        req.body.description !== null &&
        typeof req.body.description !== "string"
      ) {
        res.status(400).json({ message: "Описание должно быть строкой или null" });
        return;
      }
      if (
        Object.prototype.hasOwnProperty.call(req.body, "frequency") &&
        req.body.frequency !== "daily"
      ) {
        res.status(400).json({ message: "Поддерживается только ежедневная частота (daily)" });
        return;
      }
      if (
        Object.prototype.hasOwnProperty.call(req.body, "is_active") &&
        typeof req.body.is_active !== "boolean"
      ) {
        res.status(400).json({ message: "is_active должно быть boolean" });
        return;
      }
      if (Object.prototype.hasOwnProperty.call(req.body, "dream_id")) {
        if (req.body.dream_id !== null && !isValidUuid(req.body.dream_id)) {
          res.status(400).json({ message: "Некорректный идентификатор мечты" });
          return;
        }
        if (
          typeof req.body.dream_id === "string" &&
          !(await DreamModel.findByIdForUser(req.body.dream_id, req.user!.id))
        ) {
          res.status(404).json({ message: "Мечта не найдена" });
          return;
        }
      }

      const update = { ...req.body };
      if (typeof update.title === "string") {
        update.title = update.title.trim();
      }
      const updated = await HabitModel.updateById(req.params.id as string, req.user!.id, update);
      if (!updated) {
        res.status(404).json({ message: "Привычка не найдена" });
        return;
      }
      res.status(200).json(updated);
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Ошибка при обновлении привычки" });
    }
  }

  static async deleteHabit(req: AuthRequest, res: Response) {
    try {
      if (!isValidUuid(req.params.id)) {
        res.status(400).json({ message: "Некорректный идентификатор привычки" });
        return;
      }
      const deleted = await HabitModel.deleteById(req.params.id as string, req.user!.id);
      if (!deleted) {
        res.status(404).json({ message: "Привычка не найдена" });
        return;
      }
      res.status(204).send();
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Ошибка при удалении привычки" });
    }
  }
}
