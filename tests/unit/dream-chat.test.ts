import { beforeEach, describe, expect, it, jest } from "@jest/globals";

jest.mock("../../server/src/models/database", () => ({ query: jest.fn() }));
jest.mock("../../server/src/models/Dream", () => ({
  DreamModel: { findByIdWithPlanForUser: jest.fn() },
}));
jest.mock("../../server/src/services/planAi/planService", () => ({
  planAiService: {
    confirmRevision: jest.fn(),
    assertAiAccess: jest.fn(),
    claimChatAccess: jest.fn(),
  },
}));
jest.mock("../../server/src/services/dreamAgent", () => ({ runDreamAgent: jest.fn() }));

import { AppError } from "../../server/src/middleware/errorHandler";
import pool from "../../server/src/models/database";
import { DreamModel } from "../../server/src/models/Dream";
import { runDreamAgent } from "../../server/src/services/dreamAgent";
import { dreamChatService } from "../../server/src/services/dreamChat";
import { planAiService } from "../../server/src/services/planAi/planService";

const mockPoolQuery = jest.mocked(pool.query);
const mockDreamLookup = jest.mocked(DreamModel.findByIdWithPlanForUser);
const mockRunDreamAgent = jest.mocked(runDreamAgent);
const mockPlanAiService = jest.mocked(planAiService);
const mockDream = {
  id: "dream",
  user_id: "user",
  title: "Мечта",
  description: null,
  image_url: null,
  target_date: null,
  is_ai_generated: false,
  dream_status: "not_started",
  plan_status: "not_started",
  progress: 0,
  created_at: new Date(),
  updated_at: new Date(),
  stages: [],
} as NonNullable<Awaited<ReturnType<typeof DreamModel.findByIdWithPlanForUser>>>;
const queryResult = (rows: Record<string, unknown>[] = []) => ({
  command: "SELECT",
  rowCount: rows.length,
  oid: 0,
  fields: [],
  rows,
});
const plan = [
  {
    title: "Начало",
    tasks: [{ title: "Подготовить материалы", description: null, deadline: null }],
  },
];
const expires = new Date(Date.now() + 60_000);
const proposed = { proposalId: "proposal", expiresAt: expires, plan: { stages: plan } };

describe("Доступ к чату и сохранение переписки", () => {
  beforeEach(() => {
    jest.resetAllMocks();
    mockDreamLookup.mockResolvedValue(mockDream);
  });

  it("отклоняет запрос к чужой мечте до чтения переписки", async () => {
    mockDreamLookup.mockResolvedValue(undefined);
    await expect(dreamChatService.history("dream", "other-user")).rejects.toMatchObject({
      statusCode: 404,
    });
    expect(mockPoolQuery).not.toHaveBeenCalled();
  });

  it("сохраняет вопрос до генерации ответа и записывает черновик плана из ответа ИИ", async () => {
    mockPoolQuery.mockResolvedValue(queryResult());
    mockRunDreamAgent.mockResolvedValue({ text: "Вот план", proposal: proposed });
    await dreamChatService.send("dream", "user", "Хочу начать");
    expect(mockRunDreamAgent).toHaveBeenCalledWith({
      dream: mockDream,
      userId: "user",
      history: [],
      instruction: "Хочу начать",
    });
    expect(mockPoolQuery.mock.calls[1][1]).toEqual([
      "dream",
      "user",
      "user",
      "Хочу начать",
      null,
      null,
    ]);
    expect(mockPoolQuery.mock.invocationCallOrder[1]).toBeLessThan(
      mockRunDreamAgent.mock.invocationCallOrder[0],
    );
    expect(mockPoolQuery.mock.calls[2][1]).toEqual([
      "dream",
      "user",
      "assistant",
      expect.any(String),
      JSON.stringify(plan),
      "proposal",
    ]);
  });

  it("сохраняет ответ без плана и закрепляет доступ к чату за выбранной мечтой", async () => {
    mockPoolQuery.mockResolvedValue(queryResult());
    mockRunDreamAgent.mockResolvedValue({ text: "Начните с простых упражнений." });
    await dreamChatService.send("dream", "user", "С чего начать?");
    expect(mockPlanAiService.claimChatAccess).toHaveBeenCalledWith("user", "dream");
    expect(mockPoolQuery.mock.calls[2][1]).toEqual([
      "dream",
      "user",
      "assistant",
      "Начните с простых упражнений.",
      null,
      null,
    ]);
  });

  it("сохраняет неудачную попытку и возвращает ошибку сервиса ИИ", async () => {
    mockPoolQuery.mockResolvedValue(queryResult());
    const failure = new AppError(
      "Не удалось подключиться к GigaChat",
      503,
      "AI_PROVIDER_UNAVAILABLE",
    );
    mockRunDreamAgent.mockRejectedValue(failure);
    await expect(dreamChatService.send("dream", "user", "Составь план")).rejects.toBe(failure);
    expect(mockPoolQuery.mock.calls[1][1]).toEqual([
      "dream",
      "user",
      "user",
      "Составь план",
      null,
      null,
    ]);
    expect(mockPoolQuery.mock.calls[2][1]).toEqual([
      "dream",
      "user",
      "assistant",
      failure.message,
      null,
      null,
    ]);
    expect(mockPlanAiService.claimChatAccess).not.toHaveBeenCalled();
  });

  it("восстанавливает только последний черновик с действующим сроком подтверждения", async () => {
    const base = {
      role: "assistant",
      text: "План",
      plan,
      proposal_draft: { stages: plan },
      proposal_id: "proposal",
      expires_at: expires,
      confirmed: false,
      consumed_at: null,
    };
    mockPoolQuery.mockResolvedValue(
      queryResult([
        { ...base, id: "1" },
        { ...base, id: "2" },
      ]),
    );
    const history = await dreamChatService.history("dream", "user");
    expect(history[0].proposalId).toBeUndefined();
    expect(history[1].proposalId).toBe("proposal");
    await expect(dreamChatService.confirm("dream", "user", "proposal", "1")).rejects.toMatchObject({
      statusCode: 409,
    });
    expect(mockPlanAiService.confirmRevision).not.toHaveBeenCalled();
  });
});
