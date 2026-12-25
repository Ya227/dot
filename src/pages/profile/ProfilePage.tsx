import React, { useState } from "react";

import { EmailForm, useEmailForm } from "./EmailForm";
import { NameForm, useNameForm } from "./NameForm";
import { PasswordForm, usePasswordForm } from "./PasswordForm";
import { ProfileCard } from "./ProfileCard";
import * as S from "./ProfilePage.styles";
import { SubscriptionPanel } from "./SubscriptionPanel";
import { clearSessionAndRedirect, useLogoutMutation, useGetMeQuery } from "../../services/authApi";

export const ProfilePage = () => {
  const [activeTab, setActiveTab] = useState<"settings" | "subscription">("settings");
  const { data: me, isLoading, isError, refetch } = useGetMeQuery();
  const [logout, { isLoading: loggingOut }] = useLogoutMutation();

  // Keep drafts when switching between settings and the subscription tab.
  const name = useNameForm(me, refetch);
  const email = useEmailForm(me, refetch);
  const password = usePasswordForm();
  const handleLogout = async () => {
    await logout();
    clearSessionAndRedirect();
  };
  if (isLoading) {
    return (
      <S.PageWrapper>
        <S.Container>Загрузка профиля…</S.Container>
      </S.PageWrapper>
    );
  }
  if (isError || !me) {
    return (
      <S.PageWrapper>
        <S.Container>
          Не удалось загрузить профиль. <button onClick={() => refetch()}>Повторить</button>
        </S.Container>
      </S.PageWrapper>
    );
  }

  return (
    <S.PageWrapper>
      <S.Container>
        <S.PageHeader>
          <span>ЛИЧНОЕ ПРОСТРАНСТВО</span>
          <h1>Профиль и настройки</h1>
          <p>Сделайте DotDream по-настоящему своим.</p>
        </S.PageHeader>

        <S.ContentGrid>
          <ProfileCard
            me={me}
            firstName={name.firstName}
            lastName={name.lastName}
            refetch={refetch}
          />
          <S.SettingsCard>
            <S.Tabs>
              <S.Tab active={activeTab === "settings"} onClick={() => setActiveTab("settings")}>
                Настройки
              </S.Tab>
              <S.Tab
                active={activeTab === "subscription"}
                onClick={() => setActiveTab("subscription")}
              >
                Подписка
              </S.Tab>
            </S.Tabs>

            {activeTab === "subscription" ? (
              <SubscriptionPanel me={me} />
            ) : (
              <>
                <NameForm {...name} />
                <EmailForm {...email} />
                <PasswordForm {...password} />
              </>
            )}
          </S.SettingsCard>
        </S.ContentGrid>
        <S.LogoutButton type="button" onClick={handleLogout} disabled={loggingOut}>
          {loggingOut ? "Выходим…" : "Выйти из аккаунта"}
        </S.LogoutButton>
      </S.Container>
    </S.PageWrapper>
  );
};

export default ProfilePage;
