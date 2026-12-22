const assert = require("node:assert/strict");
const { describe, it, expect, afterEach } = require("@jest/globals");

jest.mock("../../server/src/services/wildberries", () => ({
  ...jest.requireActual("../../server/src/services/wildberries"),
  searchWildberriesProducts: jest.fn(),
}));

const { buildWildberriesSearchUrl } = require("../../server/src/controllers/WildberriesController");
const { searchWildberriesProducts } = require("../../server/src/services/wildberries");
const {
  searchChatProducts,
  searchLearningResources,
} = require("../../server/src/services/chatResources");

afterEach(() => {
  jest.restoreAllMocks();
  searchWildberriesProducts.mockReset();
});

describe("Wildberries search URL", () => {
  it("encodes the search term in the WB catalog search route", () => {
    const term = "лыжи & ботинки";
    const url = new URL(buildWildberriesSearchUrl(`  ${term}  `));

    assert.equal(url.origin, "https://www.wildberries.ru");
    assert.equal(url.pathname, "/catalog/0/search.aspx");
    assert.equal(url.searchParams.get("search"), term);
  });
});

describe("Поиск ресурсов для ИИ-чата", () => {
  it("при блокировке Wildberries возвращает ссылку с запросом, сформированным ИИ", async () => {
    const query = "графитные карандаши";
    searchWildberriesProducts.mockRejectedValue(new Error("HTTP 498"));
    jest.spyOn(console, "warn").mockImplementation(() => {});
    const result = await searchChatProducts(query);
    expect(searchWildberriesProducts).toHaveBeenCalledWith(query, expect.any(Number));
    expect(result.status).toBe("search_links");
    expect(result.results).toHaveLength(1);
    expect(new URL(result.results[0].url).searchParams.get("search")).toBe(query);
  });

  it("возвращает найденные товары с ценой и отбрасывает некорректные ссылки", async () => {
    const valid = {
      title: "Карандаши",
      url: "https://www.wildberries.ru/catalog/123/detail.aspx",
      price: 500,
      source: "Wildberries",
    };
    searchWildberriesProducts.mockResolvedValue([
      valid,
      { ...valid, url: "https://example.invalid/product" },
    ]);
    const result = await searchChatProducts("карандаши");
    expect(result.status).toBe("found");
    expect(result.results).toEqual([valid]);
  });

  it("возвращает статьи из доступного источника, если второй источник недоступен", async () => {
    const fetchMock = jest.spyOn(global, "fetch").mockImplementation(async (url) => {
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
    expect(fetchMock).toHaveBeenCalledTimes(2);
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
