import { useEffect, useState } from "react";

import {
  ResourceProduct,
  getProductQuery,
  searchFakeStore,
  searchMakeup,
  searchWildberries,
} from "./catalogs";
import { logAboutDreamError, logAboutDreamWarning } from "../aboutDreamLogger";

const resourceCache = new Map<string, ResourceProduct[]>();

export function useResources(dreamTitle: string) {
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

      const requestInit = { signal: controller.signal };
      async function load(source: string, request: Promise<ResourceProduct[]>) {
        try {
          appendProducts(await request);
        } catch (error) {
          if (controller.signal.aborted) return;
          if (source === "Wildberries") setWbUnavailable(true);
          recordError(source, error);
        }
      }
      await Promise.all([
        load("Fake Store API", searchFakeStore(normalizedTitle, requestInit)),
        load("Makeup API", searchMakeup(normalizedTitle, requestInit)),
        load("Wildberries", searchWildberries(productQuery, requestInit)),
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
  }, [cacheKey, normalizedTitle, productQuery]);

  return { productQuery, products, isLoading, wbUnavailable };
}
