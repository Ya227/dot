import React, { useEffect, useState } from "react";

import { logAboutDreamError, logAboutDreamWarning } from "./aboutDreamLogger";
import { PlanSectionTitle } from "./planDream.styles";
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

interface ResourcesProps {
  dreamTitle: string;
  visible: boolean;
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

export const Resources: React.FC<ResourcesProps> = ({ dreamTitle, visible }) => {
  const [products, setProducts] = useState<ResourceProduct[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [wbUnavailable, setWbUnavailable] = useState(false);

  const normalizedTitle = dreamTitle.trim();
  const productQuery = getProductQuery(normalizedTitle);
  const cacheKey = normalizedTitle.toLocaleLowerCase();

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
        logAboutDreamWarning("Resources", `Источник ресурсов недоступен: ${source}`, {
          source,
          dreamTitle: normalizedTitle,
          productQuery,
          abortReason: controller.signal.aborted ? "Отменён при смене вкладки или мечты" : null,
        });
        if (!controller.signal.aborted) {
          logAboutDreamError(
            "Resources",
            `Ошибка запроса источника: ${source}`,
            {
              source,
              dreamTitle: normalizedTitle,
              productQuery,
            },
            error,
          );
        }
      };

      const allTokens = getKeywords(normalizedTitle).map((word) => word.toLowerCase());
      const requestInit = { signal: controller.signal };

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
          if (!controller.signal.aborted) {
            recordError("Fake Store API", error);
          }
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
          if (!controller.signal.aborted) {
            recordError("Makeup API", error);
          }
        }
      };

      const wildberriesRequest = async () => {
        const url = new URL("wb-search", API_BASE_URL);
        url.searchParams.set("q", productQuery);
        console.info("[AboutDream:Resources] Запрос товаров Wildberries отправлен", {
          url: url.toString(),
          dreamTitle: normalizedTitle,
          productQuery,
          timeoutMs: 25000,
        });
        try {
          const data = await fetchJson<{ products: ResourceProduct[] }>(
            url.toString(),
            requestInit,
            25000,
          );
          const productsFromWb = data.products || [];
          console.info("[AboutDream:Resources] Ответ Wildberries получен", {
            url: url.toString(),
            productCount: productsFromWb.length,
          });
          appendProducts(productsFromWb);
        } catch (error) {
          if (!controller.signal.aborted) {
            setWbUnavailable(true);
            recordError("Wildberries", error);
          }
        }
      };

      await Promise.allSettled([fakeStoreRequest(), makeupApiRequest(), wildberriesRequest()]);

      if (!controller.signal.aborted) {
        if (collectedProducts.some((product) => product.source === "Wildberries")) {
          resourceCache.set(cacheKey, collectedProducts);
        }
        setIsLoading(false);
      }
    };

    void loadResources();
    return () => controller.abort();
  }, [cacheKey, normalizedTitle, productQuery]);

  return (
    <S.ResourcesContainer $visible={visible}>
      <S.ResourcesHeader>
        <div>
          <PlanSectionTitle>Товары для осуществления вашей мечты</PlanSectionTitle>
        </div>
      </S.ResourcesHeader>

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

      {isLoading && <S.ResourcesMessage>Ищем подходящие товары...</S.ResourcesMessage>}

      {!isLoading && wbUnavailable && (
        <S.ResourcesMessage>
          Не удалось загрузить карточки товаров. Можно открыть поиск в магазине.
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
