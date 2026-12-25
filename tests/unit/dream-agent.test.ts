import { beforeEach, describe, expect, it, jest } from "@jest/globals";

jest.mock("../../server/src/services/planAi/planService", () => ({
  planAiService: { generate: jest.fn(), revise: jest.fn() },
}));
jest.mock("../../server/src/services/chatResources", () => ({
  searchChatProducts: jest.fn(),
  searchLearningResources: jest.fn(),
}));

import {
  searchLearningResources,
  searchChatProducts,
} from "../../server/src/services/chatResources";
import { runDreamAgent } from "../../server/src/services/dreamAgent";
import { planAiService } from "../../server/src/services/planAi/planService";

import type { GigaChatMessage } from "../../server/src/services/planAi/gigachatProvider";

type AgentInput = Parameters<typeof runDreamAgent>[0];
type AgentChat = NonNullable<Parameters<typeof runDreamAgent>[1]>["chat"];
const mockPlanAiService = jest.mocked(planAiService);
const mockSearchChatProducts = jest.mocked(searchChatProducts);
const mockSearchLearningResources = jest.mocked(searchLearningResources);

const context: AgentInput = {
  dream: {
    id: "dream",
    title: "Научиться рисовать",
    description: null,
    target_date: null,
    progress: 0,
    stages: [],
  },
  userId: "user",
  history: [],
  instruction: "Что делать?",
};
const call = (name: string, args: Record<string, unknown> = {}): GigaChatMessage => ({
  role: "assistant",
  content: "",
  functions_state_id: "function-state",
  function_call: { name, arguments: args },
});
const answer = (content: string): GigaChatMessage => ({ role: "assistant", content });

describe("ИИ-помощник в чате о мечте", () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  it("учитывает историю переписки и отвечает на вопрос без изменения плана", async () => {
    const chat = jest.fn<AgentChat>().mockResolvedValue(answer("Начните с карандаша и бумаги."));
    const history: AgentInput["history"] = [{ role: "user", text: "У меня есть альбом" }];
    const result = await runDreamAgent({ ...context, history }, { chat });
    expect(result.text).toContain("карандаша");
    expect(chat.mock.calls[0][0]).toContainEqual({ role: "user", content: "У меня есть альбом" });
    expect(mockPlanAiService.generate).not.toHaveBeenCalled();
    expect(mockPlanAiService.revise).not.toHaveBeenCalled();
  });

  it("создаёт черновик плана по запросу пользователя", async () => {
    const proposal = { proposalId: "proposal", expiresAt: new Date(), plan: { stages: [] } };
    mockPlanAiService.generate.mockResolvedValue(proposal);
    const chat = jest
      .fn<AgentChat>()
      .mockResolvedValue(call("create_plan", { instruction: "Два этапа" }));
    const result = await runDreamAgent(context, { chat });
    expect(result.proposal).toEqual(proposal);
    expect(mockPlanAiService.generate).toHaveBeenCalledWith("dream", "user", "Два этапа");
    expect(chat).toHaveBeenCalledTimes(1);
  });

  it("учитывает текущий черновик при изменении плана", async () => {
    mockPlanAiService.revise.mockResolvedValue({
      proposalId: "draft",
      expiresAt: new Date(),
      plan: { stages: [] },
    });
    const chat = jest
      .fn<AgentChat>()
      .mockResolvedValue(call("update_plan", { instruction: "Убери второй шаг" }));
    await runDreamAgent(
      {
        ...context,
        history: [{ role: "assistant", text: "План", plan: [], proposalId: "draft" }],
      },
      { chat },
    );
    expect(mockPlanAiService.revise).toHaveBeenCalledWith(
      "dream",
      "user",
      "Убери второй шаг",
      "draft",
    );
  });

  it("добавляет в ответ ссылки на найденные источники", async () => {
    mockSearchLearningResources.mockResolvedValue({
      status: "found",
      note: "Открытая статья",
      results: [
        { title: "Рисование", url: "https://ru.wikipedia.org/wiki/Рисование", source: "Википедия" },
      ],
    });
    const chat = jest
      .fn<AgentChat>()
      .mockResolvedValueOnce(call("search_resources", { query: "рисование" }))
      .mockResolvedValueOnce(answer("Изучите основы рисунка."));
    const result = await runDreamAgent(context, { chat });
    expect(mockSearchLearningResources).toHaveBeenCalledWith("рисование");
    expect(chat.mock.calls[1][0]).toContainEqual({
      role: "function",
      name: "search_resources",
      content: expect.stringContaining("Рисование"),
    });
    expect(result.text).toContain("https://ru.wikipedia.org/wiki/Рисование");
    expect(result.proposal).toBeUndefined();
  });

  it("показывает задачи из плана и оставляет их без изменений", async () => {
    const dream = {
      ...context.dream,
      progress: 50,
      stages: [
        {
          id: "stage",
          dream_id: "dream",
          title: "Основы",
          stage_order: 1,
          status: "in_progress",
          progress: 50,
          created_at: new Date(),
          updated_at: new Date(),
          tasks: [
            {
              id: "task",
              stage_id: "stage",
              title: "Штриховка",
              description: null,
              is_completed: false,
              is_ai_generated: true,
              deadline: null,
              task_order: 1,
              created_at: new Date(),
              updated_at: new Date(),
            },
          ],
        },
      ],
    };
    const chat = jest
      .fn<AgentChat>()
      .mockResolvedValueOnce(call("get_plan"))
      .mockResolvedValueOnce(answer("Следующая задача — штриховка."));
    const result = await runDreamAgent({ ...context, dream }, { chat });
    expect(chat.mock.calls[1][0]).toContainEqual({
      role: "function",
      name: "get_plan",
      content: expect.stringContaining("Штриховка"),
    });
    expect(result.proposal).toBeUndefined();
    expect(mockPlanAiService.revise).not.toHaveBeenCalled();
  });

  it("сохраняет ссылку на поиск товара при сбое генерации ответа", async () => {
    mockSearchChatProducts.mockResolvedValue({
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
      .fn<AgentChat>()
      .mockResolvedValueOnce(call("search_products", { query: "карандаши" }))
      .mockRejectedValueOnce(new Error("Unavailable"));
    const result = await runDreamAgent(context, { chat });
    expect(result.text).toContain("Откройте поиск товаров.");
    expect(result.text).toContain("https://www.wildberries.ru/");
  });

  it("ограничивает повторные запросы к инструментам и возвращает итоговый ответ", async () => {
    const chat = jest.fn<AgentChat>().mockResolvedValue(call("get_plan"));
    const result = await runDreamAgent(context, { chat });
    expect(chat).toHaveBeenCalledTimes(4);
    expect(chat.mock.calls.map((args) => args[2])).toEqual([true, true, true, false]);
    expect(result.text).toBe("Для этой мечты пока нет плана.");
    expect(mockPlanAiService.generate).not.toHaveBeenCalled();
  });
});
