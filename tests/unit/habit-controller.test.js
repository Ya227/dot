const { beforeEach, describe, expect, it } = require("@jest/globals");

jest.mock("../../server/src/models", () => ({
  HabitCompletionModel: { markCompleted: jest.fn(), getDailyActivity: jest.fn() },
}));

const { HabitController } = require("../../server/src/controllers/HabitController");
const { HabitCompletionModel } = require("../../server/src/models");

const habitId = "00000000-0000-4000-8000-000000000701";
const userId = "00000000-0000-4000-8000-000000000702";
const request = (date, timeZone = "Europe/Moscow") => ({
  params: { id: habitId },
  user: { id: userId },
  body: { completed_on: date },
  query: { timeZone },
});

function mockResponse() {
  const response = { status: jest.fn(), json: jest.fn() };
  response.status.mockReturnValue(response);
  return response;
}

describe("Отметки выполнения привычек", () => {
  beforeEach(() => jest.resetAllMocks());

  it("передаёт в модель корректную дату и часовой пояс авторизованного пользователя", async () => {
    const completion = { habit_id: habitId, completed_on: "2024-02-29" };
    HabitCompletionModel.markCompleted.mockResolvedValue(completion);
    const response = mockResponse();
    await HabitController.createHabitCompletion(request("2024-02-29"), response);
    expect(HabitCompletionModel.markCompleted).toHaveBeenCalledWith(
      habitId,
      userId,
      "2024-02-29",
      "Europe/Moscow",
    );
    expect(response.status).toHaveBeenCalledWith(200);
    expect(response.json).toHaveBeenCalledWith(completion);
  });

  it("отклоняет 29 февраля невисокосного года до обращения к БД", async () => {
    const response = mockResponse();
    await HabitController.createHabitCompletion(request("2025-02-29"), response);
    expect(response.status).toHaveBeenCalledWith(400);
    expect(HabitCompletionModel.markCompleted).not.toHaveBeenCalled();
  });

  it("отклоняет некорректный часовой пояс до обращения к БД", async () => {
    const response = mockResponse();
    await HabitController.createHabitCompletion(request("2026-12-20", "Invalid/Zone"), response);
    expect(response.status).toHaveBeenCalledWith(400);
    expect(HabitCompletionModel.markCompleted).not.toHaveBeenCalled();
  });

  it.each([
    ["inactive", 400],
    ["invalid_date", 400],
    [undefined, 404],
  ])("возвращает корректный HTTP-статус при результате %s", async (result, status) => {
    HabitCompletionModel.markCompleted.mockResolvedValue(result);
    const response = mockResponse();
    await HabitController.createHabitCompletion(request("2026-12-20"), response);
    expect(response.status).toHaveBeenCalledWith(status);
  });
});
