import React, { useEffect, useState } from "react";

import * as S from "./Resources.styles";
import { API_BASE_URL } from "../../services/apiBaseUrl";

interface ResourceProduct {
  id: string;
  title: string;
  price?: number;
  currency?: string;
  image?: string;
  url: string;
  source: string;
}

const resourceCache = new Map<string, ResourceProduct[]>();

interface DummyJsonProduct {
  id: number;
  title: string;
  price: number;
  thumbnail?: string;
  images?: string[];
}

interface DummyJsonSearchResponse {
  products: DummyJsonProduct[];
}

interface TranslationResponse {
  responseStatus: number;
  responseDetails: string;
  responseData: {
    translatedText: string;
  };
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

interface EbayItemSummary {
  itemId: string;
  title: string;
  price?: {
    value: string;
    currency: string;
  };
  image?: {
    imageUrl: string;
  };
  itemWebUrl: string;
}

interface EbaySearchResponse {
  itemSummaries?: EbayItemSummary[];
}

interface BestBuyProduct {
  sku: number;
  name: string;
  salePrice?: number;
  regularPrice?: number;
  image?: string;
  url?: string;
}

interface BestBuyResponse {
  products?: BestBuyProduct[];
}

interface EtsyListing {
  listing_id: number;
  title: string;
  price?: {
    amount: number;
    divisor: number;
    currency_code: string;
  };
  url?: string;
  images?: Array<{ url_570xN?: string; url_170x135?: string }>;
}

interface EtsyResponse {
  results?: EtsyListing[];
}

interface ResourcesProps {
  dreamTitle: string;
  visible: boolean;
  ebayAccessToken?: string;
  bestBuyApiKey?: string;
  etsyApiKey?: string;
}

const getKeywords = (title: string): string[] =>
  Array.from(new Set((title.match(/[\p{L}\p{N}]+/gu) || []).filter((word) => word.length > 2)));

function getProductQuery(title: string): string {
  const subject = title
    .replace(/^(?:я\s+)?(?:хочу|мечтаю)(?:\s+об?)?\s+/iu, "")
    .replace(
      /^(?:научиться\s+)?(?:играть на|кататься на|стать|купить|приобрести|освоить|заняться|научиться)\s+/iu,
      "",
    )
    .replace(/[.!?]+$/, "")
    .trim();
  if (/^(?:лыжник(?:ом)?|лыжниц(?:а|ей)|лыжах)$/iu.test(subject)) return "лыжи";
  if (/^горных лыжах$/iu.test(subject)) return "горные лыжи";
  return subject || title;
}

const formatPrice = (price?: number, currency = "USD"): string => {
  if (price === undefined || !Number.isFinite(price) || price <= 0) {
    return "Цена не указана";
  }
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency,
  }).format(price);
};

const fetchJson = async <T,>(url: string, init?: RequestInit, timeoutMs = 8000): Promise<T> => {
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

export const Resources: React.FC<ResourcesProps> = ({
  dreamTitle,
  visible,
  ebayAccessToken,
  bestBuyApiKey,
  etsyApiKey,
}) => {
  const [products, setProducts] = useState<ResourceProduct[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [wbUnavailable, setWbUnavailable] = useState(false);

  const normalizedTitle = dreamTitle.trim();
  const productQuery = getProductQuery(normalizedTitle);
  const cacheKey = JSON.stringify([
    normalizedTitle.toLocaleLowerCase(),
    Boolean(ebayAccessToken),
    Boolean(bestBuyApiKey),
    Boolean(etsyApiKey),
  ]);

  useEffect(() => {
    setWbUnavailable(false);
    if (!normalizedTitle) {
      setProducts([]);
      setIsLoading(false);
      return;
    }

    const cachedProducts = resourceCache.get(cacheKey);
    if (cachedProducts) {
      setProducts(cachedProducts);
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();
    let collectedProducts: ResourceProduct[] = [];
    setProducts([]);
    setIsLoading(true);

    const loadResources = async () => {
      const appendProducts = (newItems: ResourceProduct[]) => {
        if (controller.signal.aborted || newItems.length === 0) return;
        const existingIds = new Set(collectedProducts.map((item) => item.id));
        const uniqueNew = newItems.filter((item) => !existingIds.has(item.id));
        if (uniqueNew.length === 0) return;
        collectedProducts = [...collectedProducts, ...uniqueNew];
        setProducts(collectedProducts);
      };

      const recordError = (source: string, error: unknown) => {
        console.warn(source, error);
      };

      const querySet = new Set([normalizedTitle, ...getKeywords(normalizedTitle)]);
      if (/[а-яё]/i.test(normalizedTitle)) {
        try {
          const url = new URL("https://api.mymemory.translated.net/get");
          url.searchParams.set("q", normalizedTitle);
          url.searchParams.set("langpair", "ru|en");
          const translation = await fetchJson<TranslationResponse>(url.toString(), {
            signal: controller.signal,
          });

          if (translation.responseStatus !== 200) {
            throw new Error(translation.responseDetails || "Сервис не вернул перевод");
          }

          const translatedPhrase = translation.responseData.translatedText.trim();
          if (translatedPhrase && !/[а-яё]/i.test(translatedPhrase)) {
            querySet.add(translatedPhrase);
            getKeywords(translatedPhrase).forEach((word) => querySet.add(word));
          }
        } catch (error) {
          recordError("Переводчик MyMemory", error);
        }
      }

      const searchQueries = Array.from(querySet);
      const allTokens = Array.from(
        new Set(
          searchQueries.flatMap((query) => getKeywords(query).map((word) => word.toLowerCase())),
        ),
      );
      const requestInit = { signal: controller.signal };

      const dummyJsonRequest = async () => {
        const responses = await Promise.all(
          searchQueries.map(async (query) => {
            try {
              const url = new URL("https://dummyjson.com/products/search");
              url.searchParams.set("q", query);
              return await fetchJson<DummyJsonSearchResponse>(url.toString(), requestInit);
            } catch (error) {
              if (!controller.signal.aborted) {
                recordError(`DummyJSON (${query})`, error);
              }
              return undefined;
            }
          }),
        );
        const uniqueProducts = new Map<number, DummyJsonProduct>();
        responses.forEach((response) =>
          response?.products.forEach((product) => uniqueProducts.set(product.id, product)),
        );

        appendProducts(
          Array.from(uniqueProducts.values()).map((product) => ({
            id: `dummyjson-${product.id}`,
            title: product.title,
            price: product.price,
            currency: "USD",
            image: product.thumbnail || product.images?.[0],
            url: `https://dummyjson.com/products/${product.id}`,
            source: "DummyJSON",
          })),
        );
      };

      const fakeStoreRequest = async () => {
        try {
          const catalog = await fetchJson<FakeStoreProduct[]>(
            "https://fakestoreapi.com/products",
            requestInit,
          );
          const matchingProducts = catalog.filter((product) => {
            const text = `${product.title} ${product.description}`.toLowerCase();
            return allTokens.some((token) => text.includes(token));
          });

          appendProducts(
            matchingProducts.map((product) => ({
              id: `fakestore-${product.id}`,
              title: product.title,
              price: product.price,
              currency: "USD",
              image: product.image,
              url: `https://fakestoreapi.com/products/${product.id}`,
              source: "Fake Store",
            })),
          );
        } catch (error) {
          recordError("Fake Store API", error);
        }
      };

      const makeupApiRequest = async () => {
        try {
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

          appendProducts(
            matchingProducts.map((product) => ({
              id: `makeup-${product.id}`,
              title: product.brand ? `${product.brand} — ${product.name}` : product.name,
              price: product.price ? Number(product.price) : undefined,
              currency: product.currency || "USD",
              image: product.image_link,
              url:
                product.product_link ||
                `https://makeup-api.herokuapp.com/api/v1/products/${product.id}.json`,
              source: "Makeup API",
            })),
          );
        } catch (error) {
          recordError("Makeup API", error);
        }
      };

      const ebayRequest = async () => {
        if (!ebayAccessToken) return;
        try {
          const responses = await Promise.all(
            searchQueries.slice(0, 5).map((query) => {
              const url = new URL("https://api.ebay.com/buy/browse/v1/item_summary/search");
              url.searchParams.set("q", query);
              url.searchParams.set("limit", "5");
              return fetchJson<EbaySearchResponse>(url.toString(), {
                ...requestInit,
                headers: {
                  Authorization: `Bearer ${ebayAccessToken}`,
                  "Content-Type": "application/json",
                },
              });
            }),
          );
          const uniqueItems = new Map<string, EbayItemSummary>();
          responses.forEach((response) =>
            (response.itemSummaries || []).forEach((item) => uniqueItems.set(item.itemId, item)),
          );

          appendProducts(
            Array.from(uniqueItems.values()).map((item) => ({
              id: `ebay-${item.itemId}`,
              title: item.title,
              price: item.price ? Number(item.price.value) : undefined,
              currency: item.price?.currency || "USD",
              image: item.image?.imageUrl,
              url: item.itemWebUrl,
              source: "eBay",
            })),
          );
        } catch (error) {
          recordError("eBay Browse API", error);
        }
      };

      const bestBuyRequest = async () => {
        if (!bestBuyApiKey) return;
        try {
          const responses = await Promise.all(
            searchQueries.slice(0, 5).map((query) => {
              const url = new URL(
                `https://api.bestbuy.com/v1/products(search=${encodeURIComponent(query)})`,
              );
              url.searchParams.set("apiKey", bestBuyApiKey);
              url.searchParams.set("format", "json");
              url.searchParams.set("pageSize", "5");
              url.searchParams.set("show", "sku,name,salePrice,regularPrice,image,url");
              return fetchJson<BestBuyResponse>(url.toString(), requestInit);
            }),
          );
          const uniqueProducts = new Map<number, BestBuyProduct>();
          responses.forEach((response) =>
            (response.products || []).forEach((product) =>
              uniqueProducts.set(product.sku, product),
            ),
          );

          appendProducts(
            Array.from(uniqueProducts.values()).map((product) => ({
              id: `bestbuy-${product.sku}`,
              title: product.name,
              price: product.salePrice ?? product.regularPrice,
              currency: "USD",
              image: product.image,
              url:
                product.url ||
                `https://www.bestbuy.com/site/searchpage.jsp?st=${encodeURIComponent(product.name)}`,
              source: "Best Buy",
            })),
          );
        } catch (error) {
          recordError("Best Buy API", error);
        }
      };

      const etsyRequest = async () => {
        if (!etsyApiKey) return;
        try {
          const responses = await Promise.all(
            searchQueries.slice(0, 5).map((query) => {
              const url = new URL("https://openapi.etsy.com/v3/application/listings/active");
              url.searchParams.set("keywords", query);
              url.searchParams.set("limit", "5");
              url.searchParams.set("includes", "Images");
              return fetchJson<EtsyResponse>(url.toString(), {
                ...requestInit,
                headers: {
                  "x-api-key": etsyApiKey,
                },
              });
            }),
          );
          const uniqueListings = new Map<number, EtsyListing>();
          responses.forEach((response) =>
            (response.results || []).forEach((item) => uniqueListings.set(item.listing_id, item)),
          );

          appendProducts(
            Array.from(uniqueListings.values()).map((item) => ({
              id: `etsy-${item.listing_id}`,
              title: item.title,
              price:
                item.price && item.price.divisor > 0
                  ? item.price.amount / item.price.divisor
                  : undefined,
              currency: item.price?.currency_code || "USD",
              image: item.images?.[0]?.url_570xN || item.images?.[0]?.url_170x135,
              url: item.url || `https://www.etsy.com/listing/${item.listing_id}`,
              source: "Etsy",
            })),
          );
        } catch (error) {
          recordError("Etsy Open API", error);
        }
      };

      const wildberriesRequest = async () => {
        try {
          const url = new URL("wb-search", API_BASE_URL);
          url.searchParams.set("q", productQuery);

          const data = await fetchJson<{ products: ResourceProduct[] }>(
            url.toString(),
            requestInit,
            25000,
          );
          appendProducts(data.products || []);
        } catch (error) {
          if (!controller.signal.aborted) {
            setWbUnavailable(true);
            recordError("Wildberries", error);
          }
        }
      };

      await Promise.allSettled([
        dummyJsonRequest(),
        fakeStoreRequest(),
        makeupApiRequest(),
        ebayRequest(),
        bestBuyRequest(),
        etsyRequest(),
        wildberriesRequest(),
      ]);

      if (!controller.signal.aborted) {
        if (collectedProducts.some((product) => product.source === "Wildberries")) {
          resourceCache.set(cacheKey, collectedProducts);
        }
        setIsLoading(false);
      }
    };

    void loadResources();
    return () => controller.abort();
  }, [cacheKey, normalizedTitle, productQuery, ebayAccessToken, bestBuyApiKey, etsyApiKey]);

  return (
    <S.ResourcesContainer $visible={visible}>
      <S.ResourcesHeader>
        <S.ResourcesTitle>Товары для осуществления вашей мечты</S.ResourcesTitle>
      </S.ResourcesHeader>

      {isLoading && <S.ResourcesMessage>Ищем подходящие товары...</S.ResourcesMessage>}

      {productQuery && (
        <S.StoreLinks>
          <S.ProductLink
            href={`https://www.wildberries.ru/catalog/0/search.aspx?search=${encodeURIComponent(productQuery)}`}
            target="_blank"
            rel="noreferrer"
          >
            Искать на Wildberries
          </S.ProductLink>
          <S.ProductLink
            href={`https://www.ozon.ru/search/?text=${encodeURIComponent(productQuery)}`}
            target="_blank"
            rel="noreferrer"
          >
            Искать на Ozon
          </S.ProductLink>
        </S.StoreLinks>
      )}

      {!isLoading && wbUnavailable && (
        <S.ResourcesMessage>
          Не удалось загрузить карточки Wildberries. Можно открыть поиск в магазине.
        </S.ResourcesMessage>
      )}

      {products.length > 0 && (
        <S.ProductGrid>
          {products.map((product) => (
            <S.ProductCard key={product.id}>
              <S.ProductImageArea>
                {product.image ? (
                  <S.ProductImage src={product.image} alt={product.title} loading="lazy" />
                ) : (
                  <S.ProductImagePlaceholder>Нет изображения</S.ProductImagePlaceholder>
                )}
              </S.ProductImageArea>
              <S.ProductDetails>
                <S.ProductSource>{product.source}</S.ProductSource>
                <S.ProductTitle>{product.title}</S.ProductTitle>
                <S.ProductFooter>
                  <S.ProductPrice>{formatPrice(product.price, product.currency)}</S.ProductPrice>
                  <S.ProductLink href={product.url} target="_blank" rel="noreferrer">
                    К товару
                  </S.ProductLink>
                </S.ProductFooter>
              </S.ProductDetails>
            </S.ProductCard>
          ))}
        </S.ProductGrid>
      )}
    </S.ResourcesContainer>
  );
};

export default Resources;
