import React, { useEffect, useState } from "react";

import * as S from "./resources.styles";

interface ResourceProduct {
  id: string;
  title: string;
  price: number;
  image?: string;
  url: string;
  source: string;
}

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

interface FakeStoreProduct {
  id: number;
  title: string;
  description: string;
  price: number;
  image?: string;
}

interface ResourceError {
  source: string;
  message: string;
}

interface ResourcesProps {
  dreamTitle: string;
}

const getKeywords = (title: string): string[] =>
  Array.from(
    new Set((title.match(/[\p{L}\p{N}]+/gu) || []).filter((word) => word.length > 2)),
  );

const formatPrice = (price: number): string =>
  new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "USD",
  }).format(price);

export const Resources: React.FC<ResourcesProps> = ({ dreamTitle }) => {
  const [products, setProducts] = useState<ResourceProduct[]>([]);
  const [errors, setErrors] = useState<ResourceError[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const keywords = getKeywords(dreamTitle);

  useEffect(() => {
    if (!keywords.length) {
      setProducts([]);
      setErrors([]);
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();
    setProducts([]);
    setErrors([]);
    setIsLoading(true);

    const loadResources = async () => {
      const nextErrors: ResourceError[] = [];
      const results: ResourceProduct[] = [];

      const dummyJsonRequest = async () => {
        try {
          const responses = await Promise.all(
            keywords.map(async (keyword) => {
              const url = new URL("https://dummyjson.com/products/search");
              url.searchParams.set("q", keyword);
              const response = await fetch(url.toString(), { signal: controller.signal });
              if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
              }
              return (await response.json()) as DummyJsonSearchResponse;
            }),
          );
          const uniqueProducts = new Map<number, DummyJsonProduct>();
          responses.forEach(({ products: foundProducts }) =>
            foundProducts.forEach((product) => uniqueProducts.set(product.id, product)),
          );
          results.push(
            ...Array.from(uniqueProducts.values()).map((product) => ({
              id: `dummyjson-${product.id}`,
              title: product.title,
              price: product.price,
              image: product.thumbnail || product.images?.[0],
              url: `https://dummyjson.com/products/${product.id}`,
              source: "DummyJSON",
            })),
          );
        } catch (error) {
          if (!controller.signal.aborted) {
            nextErrors.push({
              source: "DummyJSON",
              message: error instanceof Error ? error.message : "Не удалось загрузить товары",
            });
          }
        }
      };

      const fakeStoreRequest = async () => {
        try {
          const response = await fetch("https://fakestoreapi.com/products", {
            signal: controller.signal,
          });
          if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
          }
          const catalog = (await response.json()) as FakeStoreProduct[];
          const matchingProducts = catalog.filter((product) => {
            const text = `${product.title} ${product.description}`.toLocaleLowerCase();
            return keywords.some((keyword) => text.includes(keyword.toLocaleLowerCase()));
          });
          results.push(
            ...matchingProducts.map((product) => ({
              id: `fakestore-${product.id}`,
              title: product.title,
              price: product.price,
              image: product.image,
              url: `https://fakestoreapi.com/products/${product.id}`,
              source: "Fake Store",
            })),
          );
        } catch (error) {
          if (!controller.signal.aborted) {
            nextErrors.push({
              source: "Fake Store API",
              message: error instanceof Error ? error.message : "Не удалось загрузить товары",
            });
          }
        }
      };

      await Promise.all([dummyJsonRequest(), fakeStoreRequest()]);
      if (!controller.signal.aborted) {
        setProducts(results);
        setErrors(nextErrors);
        setIsLoading(false);
      }
    };

    void loadResources();
    return () => controller.abort();
  }, [dreamTitle]);

  return (
    <S.ResourcesContainer>
      <S.ResourcesHeader>
        <div>
          <S.ResourcesTitle>Ресурсы для вашей мечты</S.ResourcesTitle>
          <S.ResourcesDescription>
            Подобрали товары по словам из названия мечты:{" "}
            {keywords.length ? keywords.join(", ") : "добавьте название мечты"}.
          </S.ResourcesDescription>
        </div>
      </S.ResourcesHeader>

      {isLoading && <S.ResourcesMessage>Ищем подходящие товары...</S.ResourcesMessage>}

      {errors.map((error) => (
        <S.ResourcesError key={error.source} role="alert">
          Не удалось получить товары из {error.source}: {error.message}.
        </S.ResourcesError>
      ))}

      {!isLoading && products.length === 0 && errors.length === 0 && (
        <S.ResourcesMessage>
          {keywords.length
            ? "Подходящих товаров не нашлось. Попробуйте изменить название мечты."
            : "Чтобы найти товары, укажите название мечты."}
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
                  <S.ProductPrice>{formatPrice(product.price)}</S.ProductPrice>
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
