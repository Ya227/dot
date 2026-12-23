const { beforeEach, describe, expect, it } = require("@jest/globals");

jest.mock("../../server/src/services/dreamChat", () => ({
  dreamChatService: { send: jest.fn() },
}));

const { DreamChatController } = require("../../server/src/controllers/DreamChatController");
const { dreamChatService } = require("../../server/src/services/dreamChat");
const { default: errorHandler, AppError } = require("../../server/src/middleware/errorHandler");

const dreamId = "00000000-0000-4000-8000-000000000601";
const userId = "00000000-0000-4000-8000-000000000602";

async function sendRequest(instruction) {
  const request = { params: { dreamId }, user: { id: userId }, body: { instruction } };
  const response = { status: jest.fn(), json: jest.fn() };
  response.status.mockReturnValue(response);
  await DreamChatController.send(request, response, (error) =>
    errorHandler(error, request, response, jest.fn()),
  );
  return response;
}

describe("HTTP-ответы чата", () => {
  beforeEach(() => jest.resetAllMocks());

  it("возвращает историю после успешной отправки сообщения", async () => {
    const history = [{ id: "1", role: "assistant", text: "Ответ" }];
    dreamChatService.send.mockResolvedValue(history);
    const response = await sendRequest("  Составь план  ");
    expect(dreamChatService.send).toHaveBeenCalledWith(dreamId, userId, "Составь план");
    expect(response.json).toHaveBeenCalledWith(history);
    expect(response.status).not.toHaveBeenCalled();
  });

  it.each([
    [429, "AI_PROVIDER_RATE_LIMITED"],
    [502, "AI_RESPONSE_TRUNCATED"],
    [503, "AI_PROVIDER_UNAVAILABLE"],
    [504, "AI_PROVIDER_TIMEOUT"],
  ])("возвращает HTTP %i при ошибке %s", async (status, code) => {
    dreamChatService.send.mockRejectedValue(new AppError("Ошибка ИИ", status, code));
    const response = await sendRequest("Составь план");
    expect(response.status).toHaveBeenCalledWith(status);
    expect(response.json).toHaveBeenCalledTimes(1);
    expect(response.json).toHaveBeenCalledWith({ success: false, message: "Ошибка ИИ", code });
  });

  it.each([
    ["пустое", "   "],
    ["слишком длинное", "a".repeat(2001)],
  ])("отклоняет %s сообщение до вызова ИИ", async (_, instruction) => {
    const response = await sendRequest(instruction);
    expect(response.status).toHaveBeenCalledWith(400);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: "INVALID_REQUEST" }),
    );
    expect(dreamChatService.send).not.toHaveBeenCalled();
  });
});
