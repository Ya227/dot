import { API_BASE_URL } from "../../../services/apiBaseUrl";
export interface ResourceProduct {
  id: string;
  title: string;
  price?: number;
  currency?: string;
  image?: string;
  url: string;
  source: string;
}

interface FakeStoreProduct {
  id: number;
  title: string;
  description: string;
  price: number;
  image?: string;
}

interface MakeupApiProduct {
  id: number;
  name: string;
  brand?: string;
  description?: string;
  price?: string;
  price_sign?: string;
  currency?: string;
  image_link?: string;
  product_link?: string;
}

const getKeywords = (title: string): string[] =>
  Array.from(new Set((title.match(/[\p{L}\p{N}]+/gu) || []).filter((word) => word.length > 2)));

export function getProductQuery(title: string): string {
  const subject = title
    .replace(/^(?:я\s+)?(?:хочу|мечтаю)(?:\s+об?)?\s+/iu, "")
    .replace(
      /^(?:научиться\s+)?(?:играть на|кататься на|стать|купить|приобрести|освоить|заняться|научиться)\s+/iu,
      "",
    )
    .replace(/[.!?]+$/, "")
    .trim();
  return subject || title;
}

const fetchJson = async <T>(url: string, init?: RequestInit, timeoutMs = 8000): Promise<T> => {
  const timeoutController = new AbortController();
  const timer = setTimeout(() => timeoutController.abort(), timeoutMs);

  const onExternalAbort = () => timeoutController.abort();
  init?.signal?.addEventListener("abort", onExternalAbort);

  try {
    const response = await fetch(url, {
      ...init,
      signal: timeoutController.signal,
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
    init?.signal?.removeEventListener("abort", onExternalAbort);
  }
};

export async function searchFakeStore(
  title: string,
  requestInit: RequestInit,
): Promise<ResourceProduct[]> {
  const allTokens = getKeywords(title).map((word) => word.toLowerCase());
  const catalog = await fetchJson<FakeStoreProduct[]>(
    "https://fakestoreapi.com/products",
    requestInit,
  );
  const matchingProducts = catalog.filter((product) => {
    const text = `${product.title} ${product.description}`.toLowerCase();
    return allTokens.some((token) => text.includes(token));
  });

  return matchingProducts.map((product) => ({
    id: `fakestore-${product.id}`,
    title: product.title,
    price: product.price,
    currency: "USD",
    image: product.image,
    url: `https://fakestoreapi.com/products/${product.id}`,
    source: "Fake Store",
  }));
}
export async function searchMakeup(
  title: string,
  requestInit: RequestInit,
): Promise<ResourceProduct[]> {
  const allTokens = getKeywords(title).map((word) => word.toLowerCase());
  const catalog = await fetchJson<MakeupApiProduct[]>(
    "https://makeup-api.herokuapp.com/api/v1/products.json",
    requestInit,
  );
  const matchingProducts = catalog
    .filter((product) => {
      const text =
        `${product.name} ${product.brand || ""} ${product.description || ""}`.toLowerCase();
      return allTokens.some((token) => text.includes(token));
    })
    .slice(0, 10);

  return matchingProducts.map((product) => ({
    id: `makeup-${product.id}`,
    title: product.brand ? `${product.brand} — ${product.name}` : product.name,
    price: product.price ? Number(product.price) : undefined,
    currency: product.currency || "USD",
    image: product.image_link,
    url:
      product.product_link || `https://makeup-api.herokuapp.com/api/v1/products/${product.id}.json`,
    source: "Makeup API",
  }));
}
export async function searchWildberries(
  productQuery: string,
  requestInit: RequestInit,
): Promise<ResourceProduct[]> {
  const url = new URL("wb-search", API_BASE_URL);
  url.searchParams.set("q", productQuery);
  const data = await fetchJson<{ products: ResourceProduct[] }>(url.toString(), requestInit, 25000);

  return data.products || [];
}
