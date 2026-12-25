import React from "react";

import { useLocation, useNavigate, Link } from "react-router-dom";

import * as S from "./navbar.styles";
import { features } from "../brojs";
import { getAccessToken, useGetMeQuery } from "../services/authApi";

export const getLogoDestination = (isAuthenticated: boolean): string =>
  isAuthenticated ? "/dashboard" : "/";

export const Navbar = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const isLandingPage = location.pathname === "/";
  const { data: me, refetch } = useGetMeQuery(undefined, { skip: !getAccessToken() });
  const [failedAvatar, setFailedAvatar] = React.useState<string>();
  const avatar = me?.avatar_url?.trim();
  const initial = (me?.first_name?.trim() || me?.email?.trim() || "")[0]?.toUpperCase();

  const handleLogoClick = async (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
      return;
    event.preventDefault();
    if (!getAccessToken()) {
      navigate(getLogoDestination(false));
      return;
    }

    const result = await refetch();
    navigate(getLogoDestination(Boolean(result.data)));
  };

  return (
    <S.NavbarContainer>
      <S.NavInner>
        <S.LogoLink to={getLogoDestination(Boolean(getAccessToken()))} onClick={handleLogoClick}>
          d<span className="dot">.</span>t
        </S.LogoLink>
        {isLandingPage ? (
          <S.NavActions>
            <S.AuthButton variant="secondary" onClick={() => navigate("/login")}>
              Войти
            </S.AuthButton>
            <S.AuthButton variant="primary" onClick={() => navigate("/registration")}>
              Начать бесплатно
            </S.AuthButton>
          </S.NavActions>
        ) : (
          <S.NavActions>
            <S.NavLink
              to="/dashboard"
              aria-current={location.pathname === "/dashboard" ? "page" : undefined}
            >
              Дашборд
            </S.NavLink>
            {features.habits && (
              <S.NavLink
                to="/habits"
                aria-current={location.pathname === "/habits" ? "page" : undefined}
              >
                Привычки
              </S.NavLink>
            )}
            <Link to="/profile" aria-label="Профиль" style={{ textDecoration: "none" }}>
              <S.ProfileAvatar>
                {avatar && avatar !== failedAvatar ? (
                  <img src={avatar} alt="" onError={() => setFailedAvatar(avatar)} />
                ) : (
                  initial
                )}
              </S.ProfileAvatar>
            </Link>
          </S.NavActions>
        )}
      </S.NavInner>
    </S.NavbarContainer>
  );
};

export default Navbar;
