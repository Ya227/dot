const { describe, it, expect, beforeEach } = require("@jest/globals");

jest.mock("../../server/src/models/database", () => ({ query: jest.fn() }));
jest.mock("../../server/src/models/Dream", () => ({
  DreamModel: { findByIdWithPlanForUser: jest.fn() },
}));
jest.mock("../../server/src/services/planAi/planService", () => ({
  planAiService: { generate: jest.fn(), revise: jest.fn(), confirmRevision: jest.fn() },
}));

const pool = require("../../server/src/models/database");
const { DreamModel } = require("../../server/src/models/Dream");
const { planAiService } = require("../../server/src/services/planAi/planService");
const { dreamChatService } = require("../../server/src/services/dreamChat");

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
    planAiService.generate.mockResolvedValue(proposed);
    planAiService.revise.mockResolvedValue(proposed);
    await dreamChatService.send("dream", "user", "Хочу начать");
    expect(planAiService.generate).toHaveBeenCalledWith("dream", "user", "Хочу начать");
    expect(planAiService.revise).not.toHaveBeenCalled();
    expect(pool.query.mock.calls[1][1]).toEqual([
      "dream",
      "user",
      "user",
      "Хочу начать",
      null,
      null,
    ]);
    expect(pool.query.mock.invocationCallOrder[1]).toBeLessThan(
      planAiService.generate.mock.invocationCallOrder[0],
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
