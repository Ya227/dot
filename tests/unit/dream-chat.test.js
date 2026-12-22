const { describe, it, expect, beforeEach } = require("@jest/globals");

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

const pool = require("../../server/src/models/database");
const { DreamModel } = require("../../server/src/models/Dream");
const { planAiService } = require("../../server/src/services/planAi/planService");
const { runDreamAgent } = require("../../server/src/services/dreamAgent");
const { dreamChatService } = require("../../server/src/services/dreamChat");
const { AppError } = require("../../server/src/middleware/errorHandler");

const plan = [
  {
    title: "Начало",
    tasks: [{ title: "Подготовить материалы", description: null, deadline: null }],
  },
];
const expires = new Date(Date.now() + 60_000);
const proposed = { proposalId: "proposal", expiresAt: expires, plan: { stages: plan } };

describe("Server-side dream chat", () => {
  beforeEach(() => {
    jest.resetAllMocks();
    DreamModel.findByIdWithPlanForUser.mockResolvedValue({ stages: [] });
  });

  it("rejects a request for another user's dream before reading messages", async () => {
    DreamModel.findByIdWithPlanForUser.mockResolvedValue(undefined);
    await expect(dreamChatService.history("dream", "other-user")).rejects.toMatchObject({
      statusCode: 404,
    });
    expect(pool.query).not.toHaveBeenCalled();
  });

  it("saves a user message before generation and persists the assistant's draft", async () => {
    pool.query.mockResolvedValue({ rows: [] });
    runDreamAgent.mockResolvedValue({ text: "Вот план", proposal: proposed });
    await dreamChatService.send("dream", "user", "Хочу начать");
    expect(runDreamAgent).toHaveBeenCalledWith({
      dream: { stages: [] },
      userId: "user",
      history: [],
      instruction: "Хочу начать",
    });
    expect(pool.query.mock.calls[1][1]).toEqual([
      "dream",
      "user",
      "user",
      "Хочу начать",
      null,
      null,
    ]);
    expect(pool.query.mock.invocationCallOrder[1]).toBeLessThan(
      runDreamAgent.mock.invocationCallOrder[0],
    );
    expect(pool.query.mock.calls[2][1]).toEqual([
      "dream",
      "user",
      "assistant",
      expect.any(String),
      JSON.stringify(plan),
      "proposal",
    ]);
  });

  it("persists ordinary replies without a plan and claims access to the dream", async () => {
    pool.query.mockResolvedValue({ rows: [] });
    runDreamAgent.mockResolvedValue({ text: "Начните с простых упражнений." });
    await dreamChatService.send("dream", "user", "С чего начать?");
    expect(planAiService.claimChatAccess).toHaveBeenCalledWith("user", "dream");
    expect(pool.query.mock.calls[2][1]).toEqual([
      "dream",
      "user",
      "assistant",
      "Начните с простых упражнений.",
      null,
      null,
    ]);
  });

  it("persists the failed attempt and propagates the upstream HTTP error", async () => {
    pool.query.mockResolvedValue({ rows: [] });
    const failure = new AppError(
      "Не удалось подключиться к GigaChat",
      503,
      "AI_PROVIDER_UNAVAILABLE",
    );
    runDreamAgent.mockRejectedValue(failure);
    await expect(dreamChatService.send("dream", "user", "Составь план")).rejects.toBe(failure);
    expect(pool.query.mock.calls[1][1]).toEqual([
      "dream",
      "user",
      "user",
      "Составь план",
      null,
      null,
    ]);
    expect(pool.query.mock.calls[2][1]).toEqual([
      "dream",
      "user",
      "assistant",
      failure.message,
      null,
      null,
    ]);
    expect(planAiService.claimChatAccess).not.toHaveBeenCalled();
  });

  it("restores only the latest, unexpired proposal from the database", async () => {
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
    pool.query.mockResolvedValue({
      rows: [
        { ...base, id: "1" },
        { ...base, id: "2" },
      ],
    });
    const history = await dreamChatService.history("dream", "user");
    expect(history[0].proposalId).toBeUndefined();
    expect(history[1].proposalId).toBe("proposal");
    await expect(dreamChatService.confirm("dream", "user", "proposal", "1")).rejects.toMatchObject({
      statusCode: 409,
    });
    expect(planAiService.confirmRevision).not.toHaveBeenCalled();
  });
});
