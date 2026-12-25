import { afterEach, describe, expect, it, jest } from "@jest/globals";

jest.mock("../../server/src/services/wildberries", () => ({
  ...jest.requireActual<typeof import("../../server/src/services/wildberries")>(
    "../../server/src/services/wildberries",
  ),
  searchWildberriesProducts: jest.fn(),
}));

import {
  searchChatProducts,
  searchLearningResources,
} from "../../server/src/services/chatResources";
import { searchWildberriesProducts } from "../../server/src/services/wildberries";

const mockSearchWildberriesProducts = jest.mocked(searchWildberriesProducts);

afterEach(() => {
  jest.restoreAllMocks();
  mockSearchWildberriesProducts.mockReset();
});

describe("Поиск товаров и учебных материалов в чате", () => {
  it("при блокировке Wildberries возвращает ссылку с запросом, сформированным ИИ", async () => {
    const query = "карандаши & краски";
    mockSearchWildberriesProducts.mockRejectedValue(new Error("HTTP 498"));
    jest.spyOn(console, "warn").mockImplementation(() => {});
    const result = await searchChatProducts(query);
    expect(result.status).toBe("search_links");
    expect(result.results).toHaveLength(1);
    const link = new URL(result.results[0].url);
    expect(link.origin).toBe("https://www.wildberries.ru");
    expect(link.pathname).toBe("/catalog/0/search.aspx");
    expect(link.searchParams.get("search")).toBe(query);
  });

  it("возвращает найденные товары с ценой и отбрасывает некорректные ссылки", async () => {
    const valid = {
      id: "123",
      title: "Карандаши",
      url: "https://www.wildberries.ru/catalog/123/detail.aspx",
      price: 500,
      currency: "RUB",
      source: "Wildberries",
    };
    const expectedLink = {
      title: valid.title,
      url: valid.url,
      price: valid.price,
      source: valid.source,
    };
    mockSearchWildberriesProducts.mockResolvedValue([
      valid,
      { ...valid, url: "https://example.invalid/product" },
    ]);
    const result = await searchChatProducts("карандаши");
    expect(result.status).toBe("found");
    expect(result.results).toEqual([expectedLink]);
  });

  it("возвращает статьи из доступного источника, если второй источник недоступен", async () => {
    jest.spyOn(global, "fetch").mockImplementation(async (input) => {
      const url = input instanceof Request ? input.url : input;
      if (new URL(url).hostname === "ru.wikibooks.org") throw new Error("Unavailable");
      return new Response(
        JSON.stringify({
          query: {
            pages: [
              { title: "Штриховка", fullurl: "https://ru.wikipedia.org/wiki/Штриховка", index: 1 },
              { title: "Чужой сайт", fullurl: "https://example.invalid", index: 2 },
            ],
          },
        }),
      );
    });
    const result = await searchLearningResources("штриховка");
    expect(result.status).toBe("found");
    expect(result.results.map((resource) => resource.source)).toEqual(["Википедия", "Stepik"]);
    expect(result.results[0].title).toBe("Штриховка");
    expect(new URL(result.results[1].url).searchParams.get("q")).toBe("штриховка");
  });

  it("возвращает рабочие поисковые ссылки при сбое обоих источников", async () => {
    jest.spyOn(global, "fetch").mockRejectedValue(new Error("Unavailable"));
    const result = await searchLearningResources("рисование");
    expect(result.status).toBe("search_links");
    expect(result.results.map((resource) => resource.source)).toEqual([
      "Викиучебник",
      "Википедия",
      "Stepik",
    ]);
    for (const resource of result.results) {
      const url = new URL(resource.url);
      expect(url.searchParams.get("search") ?? url.searchParams.get("q")).toBe("рисование");
    }
  });
});
