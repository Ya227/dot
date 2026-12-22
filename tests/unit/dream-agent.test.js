const { describe, it, expect, beforeEach } = require("@jest/globals");

jest.mock("../../server/src/services/planAi/planService", () => ({
  planAiService: { generate: jest.fn(), revise: jest.fn() },
}));
jest.mock("../../server/src/services/chatResources", () => ({
  searchChatProducts: jest.fn(),
  searchLearningResources: jest.fn(),
}));

const { runDreamAgent } = require("../../server/src/services/dreamAgent");
const { planAiService } = require("../../server/src/services/planAi/planService");
const {
  searchLearningResources,
  searchChatProducts,
} = require("../../server/src/services/chatResources");

const context = {
  dream: { id: "dream", title: "Научиться рисовать", progress: 0, stages: [] },
  userId: "user",
  history: [],
  instruction: "Что делать?",
};
const call = (name, args = {}) => ({
  role: "assistant",
  content: "",
  functions_state_id: "function-state",
  function_call: { name, arguments: args },
});
const answer = (content) => ({ role: "assistant", content });

describe("LangGraph dream agent", () => {
  beforeEach(() => jest.resetAllMocks());

  it("answers a normal question using saved history without calling plan tools", async () => {
    const chat = jest.fn().mockResolvedValue(answer("Начните с карандаша и бумаги."));
    const history = [{ role: "user", text: "У меня есть альбом" }];
    const result = await runDreamAgent({ ...context, history }, { chat });
    expect(result.text).toContain("карандаша");
    expect(chat.mock.calls[0][0]).toContainEqual({ role: "user", content: "У меня есть альбом" });
    expect(planAiService.generate).not.toHaveBeenCalled();
    expect(planAiService.revise).not.toHaveBeenCalled();
  });

  it("creates a draft when the model invokes the create_plan tool", async () => {
    const proposal = { proposalId: "proposal", plan: { stages: [] } };
    planAiService.generate.mockResolvedValue(proposal);
    const chat = jest.fn().mockResolvedValue(call("create_plan", { instruction: "Два этапа" }));
    const result = await runDreamAgent(context, { chat });
    expect(result.proposal).toEqual(proposal);
    expect(planAiService.generate).toHaveBeenCalledWith("dream", "user", "Два этапа");
    expect(chat).toHaveBeenCalledTimes(1);
  });

  it("passes an active proposal to update_plan", async () => {
    planAiService.revise.mockResolvedValue({ proposalId: "draft", plan: { stages: [] } });
    const chat = jest
      .fn()
      .mockResolvedValue(call("update_plan", { instruction: "Убери второй шаг" }));
    await runDreamAgent(
      { ...context, history: [{ role: "assistant", text: "План", plan: [], proposalId: "draft" }] },
      { chat },
    );
    expect(planAiService.revise).toHaveBeenCalledWith("dream", "user", "Убери второй шаг", "draft");
  });

  it("returns search results to GigaChat and appends actual source links", async () => {
    searchLearningResources.mockResolvedValue({
      status: "found",
      note: "Открытая статья",
      results: [
        { title: "Рисование", url: "https://ru.wikipedia.org/wiki/Рисование", source: "Википедия" },
      ],
    });
    const chat = jest
      .fn()
      .mockResolvedValueOnce(call("search_resources", { query: "рисование" }))
      .mockResolvedValueOnce(answer("Изучите основы рисунка."));
    const result = await runDreamAgent(context, { chat });
    expect(searchLearningResources).toHaveBeenCalledWith("рисование");
    expect(chat.mock.calls[1][0]).toContainEqual({
      role: "function",
      name: "search_resources",
      content: expect.stringContaining("Рисование"),
    });
    expect(result.text).toContain("https://ru.wikipedia.org/wiki/Рисование");
    expect(result.proposal).toBeUndefined();
  });

  it("reads plan tasks through get_plan without modifying the plan", async () => {
    const dream = {
      ...context.dream,
      progress: 50,
      stages: [
        { title: "Основы", progress: 50, tasks: [{ title: "Штриховка", is_completed: false }] },
      ],
    };
    const chat = jest
      .fn()
      .mockResolvedValueOnce(call("get_plan"))
      .mockResolvedValueOnce(answer("Следующая задача — штриховка."));
    const result = await runDreamAgent({ ...context, dream }, { chat });
    expect(chat.mock.calls[1][0]).toContainEqual({
      role: "function",
      name: "get_plan",
      content: expect.stringContaining("Штриховка"),
    });
    expect(result.proposal).toBeUndefined();
    expect(planAiService.revise).not.toHaveBeenCalled();
  });

  it("keeps the product search link if the final model request fails", async () => {
    searchChatProducts.mockResolvedValue({
      status: "search_links",
      note: "Откройте поиск товаров.",
      results: [
        {
          title: "Карандаши",
          url: "https://www.wildberries.ru/catalog/0/search.aspx?search=карандаши",
          source: "Wildberries",
        },
      ],
    });
    const chat = jest
      .fn()
      .mockResolvedValueOnce(call("search_products", { query: "карандаши" }))
      .mockRejectedValueOnce(new Error("Unavailable"));
    const result = await runDreamAgent(context, { chat });
    expect(result.text).toContain("Откройте поиск товаров.");
    expect(result.text).toContain("https://www.wildberries.ru/");
  });

  it("limits repeated tool calls and requests a final answer", async () => {
    const chat = jest.fn().mockResolvedValue(call("get_plan"));
    const result = await runDreamAgent(context, { chat });
    expect(chat).toHaveBeenCalledTimes(4);
    expect(chat.mock.calls.map((args) => args[2])).toEqual([true, true, true, false]);
    expect(result.text).toBe("Для этой мечты пока нет плана.");
    expect(planAiService.generate).not.toHaveBeenCalled();
  });
});
