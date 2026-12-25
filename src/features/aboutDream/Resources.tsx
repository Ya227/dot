import React from "react";

import { PlanSectionTitle } from "./planDream.styles";
import { useResources } from "./resources/useResources";
import * as S from "./Resources.styles";
interface ResourcesProps {
  dreamTitle: string;
  visible: boolean;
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

export const Resources: React.FC<ResourcesProps> = ({ dreamTitle, visible }) => {
  const { productQuery, products, isLoading, wbUnavailable } = useResources(dreamTitle);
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
