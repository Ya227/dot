import styled from "@emotion/styled";
import { Link } from "react-router-dom";

export const NavbarContainer = styled.header`
  background: rgba(255, 255, 255, 0.92);
  border-bottom: 1px solid #e5e7eb;
  height: 72px;
  position: sticky;
  top: 0;
  z-index: 50;
  backdrop-filter: blur(16px);
  width: 100%;

  @media (max-width: 600px) {
    height: 60px;
  }
`;

export const NavInner = styled.div`
  align-items: center;
  display: flex;
  height: 100%;
  justify-content: space-between;
  margin: 0 auto;
  width: min(1200px, calc(100% - 2 * var(--page-gutter)));
  gap: 8px;
`;

export const LogoLink = styled(Link)`
  background: transparent;
  border: 0;
  padding: 0;
  font-size: 24px;
  font-weight: 700;
  color: #5b21b6;
  text-decoration: none;
  display: flex;
  align-items: center;
  cursor: pointer;

  .dot {
    color: #7c3aed;
    font-size: 32px;
    line-height: 0;
    margin: 0 2px;
  }
`;

export const NavActions = styled.nav`
  align-items: center;
  display: flex;
  gap: 16px;

  @media (max-width: 600px) {
    gap: 4px;
  }
`;

export const NavLink = styled(Link)`
  text-decoration: none;
  color: #4b5563;
  font-weight: 500;
  font-size: 15px;
  padding: 8px 12px;
  border-radius: 8px;
  transition: all 0.2s;
  cursor: pointer;

  @media (max-width: 600px) {
    padding: 10px 6px;
    font-size: 13px;
  }

  &:hover {
    color: #7c3aed;
    background-color: #f3f4f6;
  }

  &[aria-current="page"] {
    color: #7c3aed;
    background-color: #ede9fe;
    font-weight: 600;
  }
`;

export const AuthButton = styled.button<{ variant?: "primary" | "secondary" }>`
  padding: 10px 20px;
  border-radius: 8px;
  font-weight: 600;
  font-size: 14px;
  cursor: pointer;
  border: none;
  transition: all 0.2s;

  @media (max-width: 600px) {
    padding: 10px 8px;
    font-size: 13px;
  }

  ${(props) =>
    props.variant === "primary"
      ? `
    background-color: #7C3AED;
    color: white;
    &:hover { background-color: #6D28D9; }
  `
      : `
    background: transparent;
    color: #7C3AED;
    &:hover { background-color: #EDE9FE; }
  `}
`;

export const ProfileAvatar = styled.div`
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background-color: #ede9fe;
  border: 2px solid #7c3aed;
  cursor: pointer;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #7c3aed;
  font-weight: 600;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
`;
