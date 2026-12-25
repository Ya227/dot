import { beforeEach, describe, expect, it, jest } from "@jest/globals";

jest.mock("../../server/src/services/dreamChat", () => ({
  dreamChatService: { send: jest.fn() },
}));

import { DreamChatController } from "../../server/src/controllers/DreamChatController";
import { AppError, default as errorHandler } from "../../server/src/middleware/errorHandler";
import { dreamChatService } from "../../server/src/services/dreamChat";

import type { AuthRequest } from "../../server/src/middleware/auth";
import type { Response } from "express";

const dreamId = "00000000-0000-4000-8000-000000000601";
const userId = "00000000-0000-4000-8000-000000000602";

async function sendRequest(instruction: string) {
  const request = {
    params: { dreamId },
    user: { id: userId },
    body: { instruction },
  } as unknown as AuthRequest;
  const response = { status: jest.fn(), json: jest.fn() };
  response.status.mockReturnValue(response);
  await DreamChatController.send(request, response as unknown as Response, (error) =>
    errorHandler(error, request, response as unknown as Response, jest.fn()),
  );
  return response;
}

describe("Ответы сервера на сообщения в чате", () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  it("возвращает историю после успешной отправки сообщения", async () => {
    const history: Awaited<ReturnType<typeof dreamChatService.send>> = [
      { id: "1", role: "assistant", text: "Ответ" },
    ];
    jest.mocked(dreamChatService.send).mockResolvedValue(history);
    const response = await sendRequest("  Составь план  ");
    expect(dreamChatService.send).toHaveBeenCalledWith(dreamId, userId, "Составь план");
    expect(response.json).toHaveBeenCalledWith(history);
    expect(response.status).not.toHaveBeenCalled();
  });

  it.each([
    [429, "превышен лимит запросов к ИИ", "AI_PROVIDER_RATE_LIMITED"],
    [503, "сервис ИИ недоступен", "AI_PROVIDER_UNAVAILABLE"],
  ] as const)("возвращает код %i, если %s", async (status, _, code) => {
    jest.mocked(dreamChatService.send).mockRejectedValue(new AppError("Ошибка ИИ", status, code));
    const response = await sendRequest("Составь план");
    expect(response.status).toHaveBeenCalledWith(status);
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
