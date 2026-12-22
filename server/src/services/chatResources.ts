import { buildWildberriesSearchUrl, searchWildberriesProducts } from "./wildberries";

export interface ResourceLink {
  title: string;
  url: string;
  source: string;
  price?: number;
}

const wikiSources = [
  { host: "ru.wikibooks.org", source: "Викиучебник" },
  { host: "ru.wikipedia.org", source: "Википедия" },
];

function wikiSearchLink(host: string, query: string): string {
  const url = new URL(`https://${host}/w/index.php`);
  url.searchParams.set("search", query);
  return url.toString();
}

async function searchWiki(host: string, source: string, query: string): Promise<ResourceLink[]> {
  const url = new URL(`https://${host}/w/api.php`);
  url.search = new URLSearchParams({
    action: "query",
    format: "json",
    formatversion: "2",
    generator: "search",
    gsrsearch: query,
    gsrnamespace: "0",
    gsrlimit: "4",
    prop: "info",
    inprop: "url",
  }).toString();
  const response = await fetch(url, {
    headers: { "User-Agent": "DotDreamPlanner/1.0 (educational project)" },
    signal: AbortSignal.timeout(6500),
  });
  if (!response.ok) throw new Error(`MediaWiki HTTP ${response.status}`);
  const body = (await response.json()) as {
    query?: { pages?: Array<{ title?: string; fullurl?: string; index?: number }> };
  };
  return (body.query?.pages ?? [])
    .filter(
      (page) =>
        typeof page.title === "string" &&
        typeof page.fullurl === "string" &&
        page.fullurl.startsWith(`https://${host}/`),
    )
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
    .map((page) => ({ title: page.title!, url: page.fullurl!, source }));
}

export async function searchLearningResources(query: string) {
  const responses = await Promise.allSettled(
    wikiSources.map(({ host, source }) => searchWiki(host, source, query)),
  );
  const results = responses.flatMap((response) =>
    response.status === "fulfilled" ? response.value : [],
  );
  const fallback = wikiSources.map(({ host, source }) => ({
    title: `Поиск по теме «${query}»`,
    url: wikiSearchLink(host, query),
    source,
  }));
  const courseSearch = new URL("https://stepik.org/catalog/search");
  courseSearch.searchParams.set("q", query);
  const courses = {
    title: `Поиск курсов «${query}» (можно выбрать бесплатные)`,
    url: courseSearch.toString(),
    source: "Stepik",
  };
  return {
    status: results.length ? "found" : "search_links",
    results: [...(results.length ? results : fallback), courses],
    note: results.length
      ? "Найдены открытые статьи; дополнительно доступен поиск курсов."
      : "Статьи не удалось подобрать автоматически. Ссылки открывают поиск материалов и курсов.",
  };
}

export async function searchChatProducts(query: string) {
  try {
    const products = await searchWildberriesProducts(query, 6500);
    const results: ResourceLink[] = products
      .filter((product) =>
        /^https:\/\/www\.wildberries\.ru\/catalog\/\d+\/detail\.aspx$/.test(product.url),
      )
      .slice(0, 5)
      .map(({ title, url, source, price }) => ({ title, url, source, price }));
    if (results.length)
      return {
        status: "found",
        results,
        note: "Товары из выдачи Wildberries; цены могут измениться.",
      };
  } catch (error) {
    console.warn(
      "Поиск товаров в чате недоступен:",
      error instanceof Error ? error.message : "unknown",
    );
  }
  return {
    status: "search_links",
    results: [
      {
        title: `Поиск товаров «${query}»`,
        url: buildWildberriesSearchUrl(query),
        source: "Wildberries",
      },
    ],
    note: "Карточки товаров не удалось получить автоматически. Ссылка открывает поиск на Wildberries.",
  };
}
