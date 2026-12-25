import { beforeEach, describe, expect, it, jest } from "@jest/globals";

jest.mock("../../server/src/models", () => ({
  HabitCompletionModel: { markCompleted: jest.fn(), getDailyActivity: jest.fn() },
}));

import { HabitController } from "../../server/src/controllers/HabitController";
import { HabitCompletionModel } from "../../server/src/models";

import type { AuthRequest } from "../../server/src/middleware/auth";
import type { Response } from "express";

const habitId = "00000000-0000-4000-8000-000000000701";
const userId = "00000000-0000-4000-8000-000000000702";
const request = (date: string, timeZone = "Europe/Moscow"): AuthRequest =>
  ({
    params: { id: habitId },
    user: { id: userId },
    body: { completed_on: date },
    query: { timeZone },
  }) as unknown as AuthRequest;

function mockResponse() {
  const response = { status: jest.fn(), json: jest.fn() };
  response.status.mockReturnValue(response);
  return response;
}

describe("Отметки выполнения привычек", () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  it("сохраняет отметку с датой и часовым поясом текущего пользователя", async () => {
    const completion = {
      habit_id: habitId,
      completed_on: "2024-02-29",
      created_at: new Date(),
    };
    jest.mocked(HabitCompletionModel.markCompleted).mockResolvedValue(completion);
    const response = mockResponse();
    await HabitController.createHabitCompletion(
      request("2024-02-29"),
      response as unknown as Response,
    );
    expect(HabitCompletionModel.markCompleted).toHaveBeenCalledWith(
      habitId,
      userId,
      "2024-02-29",
      "Europe/Moscow",
    );
    expect(response.status).toHaveBeenCalledWith(200);
    expect(response.json).toHaveBeenCalledWith(completion);
  });

  it("отклоняет 29 февраля невисокосного года до обращения к базе данных", async () => {
    const response = mockResponse();
    await HabitController.createHabitCompletion(
      request("2025-02-29"),
      response as unknown as Response,
    );
    expect(response.status).toHaveBeenCalledWith(400);
    expect(HabitCompletionModel.markCompleted).not.toHaveBeenCalled();
  });

  it("отклоняет некорректный часовой пояс до обращения к базе данных", async () => {
    const response = mockResponse();
    await HabitController.createHabitCompletion(
      request("2026-12-20", "Invalid/Zone"),
      response as unknown as Response,
    );
    expect(response.status).toHaveBeenCalledWith(400);
    expect(HabitCompletionModel.markCompleted).not.toHaveBeenCalled();
  });

  it.each<[number, string, "inactive" | "invalid_date" | undefined]>([
    [400, "привычка неактивна", "inactive"],
    [400, "дата отметки недопустима", "invalid_date"],
    [404, "привычка не найдена", undefined],
  ])("возвращает код %i, если %s", async (status, _, result) => {
    jest.mocked(HabitCompletionModel.markCompleted).mockResolvedValue(result);
    const response = mockResponse();
    await HabitController.createHabitCompletion(
      request("2026-12-20"),
      response as unknown as Response,
    );
    expect(response.status).toHaveBeenCalledWith(status);
  });
});
