import styled from "@emotion/styled";

export const ResourcesContainer = styled.section`
  width: 100%;
  color: var(--ink);
`;

export const ResourcesHeader = styled.header`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1.5rem;
`;

export const ResourcesTitle = styled.h2`
  margin-bottom: 0.5rem;
  font-size: clamp(1.35rem, 3vw, 1.75rem);
`;

export const ResourcesMessage = styled.p`
  padding: 2rem;
  border: 1px dashed var(--border);
  border-radius: 1rem;
  background: var(--surface);
  color: var(--muted);
  text-align: center;
`;

export const ResourcesError = styled.p`
  margin-bottom: 0.75rem;
  padding: 0.875rem 1rem;
  border: 1px solid #fecaca;
  border-radius: 0.75rem;
  background: #fef2f2;
  color: #b91c1c;
  font-size: 0.875rem;
`;

export const ProductGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
  gap: 1rem;
`;

export const ProductCard = styled.article`
  display: flex;
  min-width: 0;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: 1rem;
  background: var(--page);
  box-shadow: var(--shadow);
`;

export const ProductImageArea = styled.div`
  width: 100%;
  height: 180px;
  place-items: center;
  padding: 12px;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: var(--surface);
`;

export const ProductImage = styled.img`
  max-width: 100%;
  max-height: 100%;
  width: auto;
  height: auto;
  object-fit: contain;
  display: block;
  object-fit: contain;
`;

export const ProductImagePlaceholder = styled.span`
  color: var(--muted);
  font-size: 0.875rem;
`;

export const ProductDetails = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  padding: 1rem;
`;

export const ProductSource = styled.span`
  margin-bottom: 0.5rem;
  color: var(--purple);
  font-size: 0.75rem;
  font-weight: 700;
`;

export const ProductTitle = styled.h3`
  display: -webkit-box;
  overflow: hidden;
  min-height: 2.8em;
  color: var(--ink);
  font-size: 0.95rem;
  line-height: 1.4;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
`;

export const ProductFooter = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  margin-top: auto;
  padding-top: 1rem;
`;

export const ProductPrice = styled.strong`
  color: var(--violet);
  font-size: 0.95rem;
  white-space: nowrap;
`;

export const ProductLink = styled.a`
  padding: 0.5rem 0.75rem;
  border-radius: 0.6rem;
  background: var(--lavender);
  color: var(--purple-dark);
  font-size: 0.8125rem;
  font-weight: 700;
  text-decoration: none;

  &:hover {
    background: var(--purple);
    color: #fff;
  }
`;
