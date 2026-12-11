import React, { useEffect, useId, useRef, useState } from "react";

import * as S from "./ProfilePage.styles";
import {
  useGetMeQuery,
  useUpdateProfileMutation,
  useChangeEmailMutation,
  useChangePasswordMutation,
} from "../../services/authApi";
import { getApiErrorMessage } from "../../services/dreamsApi";

const CameraIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
    <circle cx="12" cy="13" r="4" />
  </svg>
);

const SparklesIcon = () => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
  </svg>
);

const passwordByteLength = (s: string) => new TextEncoder().encode(s).length;
const emailRegex = /^\S+@\S+\.\S+$/;

const readFileAsDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Не удалось прочитать изображение"));
    };
    reader.onerror = () => reject(reader.error ?? new Error("Ошибка чтения файла"));
    reader.readAsDataURL(file);
  });

const ALLOWED_AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

type Feedback = { type: "error" | "success"; text: string } | null;

export const ProfilePage = () => {
  const [activeTab, setActiveTab] = useState<"settings" | "subscription">("settings");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarError, setAvatarError] = useState<string>("");
  const [dailyCheckIns, setDailyCheckIns] = useState(true);
  const [weeklyReflection, setWeeklyReflection] = useState(true);
  const [planAdjustments, setPlanAdjustments] = useState(false);

  const { data: me, isLoading, isError, refetch } = useGetMeQuery();
  const [updateProfile, { isLoading: savingProfile }] = useUpdateProfileMutation();
  const [changeEmail, { isLoading: savingEmail }] = useChangeEmailMutation();
  const [changePassword, { isLoading: savingPassword }] = useChangePasswordMutation();

  // ---- Имя/фамилия ----
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [nameFeedback, setNameFeedback] = useState<Feedback>(null);

  // ---- Email ----
  const [newEmail, setNewEmail] = useState("");
  const [emailPassword, setEmailPassword] = useState("");
  const [emailError, setEmailError] = useState<string>("");
  const [emailPasswordError, setEmailPasswordError] = useState<string>("");
  const [emailFeedback, setEmailFeedback] = useState<Feedback>(null);

  // ---- Пароль ----
  const [pwdOpen, setPwdOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [passwordFeedback, setPasswordFeedback] = useState<Feedback>(null);

  const firstNameId = useId();
  const lastNameId = useId();
  const newEmailId = useId();
  const emailPasswordId = useId();
  const emailFieldErrorId = useId();
  const emailPasswordErrorId = useId();

  useEffect(() => {
    if (me) {
      setFirstName(me.first_name ?? "");
      setLastName(me.last_name ?? "");
      setNewEmail(me.email);
    }
  }, [me]);

  const hasNameChanges =
    !!me &&
    (firstName.trim() !== (me.first_name ?? "").trim() ||
      lastName.trim() !== (me.last_name ?? "").trim());

  const hasEmailChanges = !!me && newEmail.trim().toLowerCase() !== me.email.toLowerCase();

  // ---- Сохранить имя/фамилию ----
  const handleSaveProfile = async () => {
    setNameFeedback(null);
    if (!firstName.trim() && !lastName.trim()) {
      setNameFeedback({ type: "error", text: "Укажите хотя бы имя или фамилию" });
      return;
    }
    try {
      await updateProfile({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
      }).unwrap();
      setNameFeedback({ type: "success", text: "Имя сохранено" });
      refetch();
    } catch (err) {
      setNameFeedback({
        type: "error",
        text: getApiErrorMessage(err, "Не удалось сохранить имя"),
      });
    }
  };

  const handleAvatarFile = async (file: File | null) => {
    if (!file) return;
    setAvatarError("");

    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
      setAvatarError("Допустимы только JPEG, PNG или WebP");
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setAvatarError("Файл больше 5 МБ");
      return;
    }

    setAvatarUploading(true);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      await updateProfile({ avatar_url: dataUrl }).unwrap();
      refetch();
    } catch (err) {
      setAvatarError(getApiErrorMessage(err, "Не удалось обновить аватар"));
    } finally {
      setAvatarUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleCancelName = () => {
    setFirstName(me?.first_name ?? "");
    setLastName(me?.last_name ?? "");
    setNameFeedback(null);
  };

  // ---- Сменить email ----
  const handleChangeEmail = async () => {
    setEmailFeedback(null);
    setEmailError("");
    setEmailPasswordError("");
    if (!me) return;

    let hasError = false;
    const trimmed = newEmail.trim();

    if (!trimmed) {
      setEmailError("Введите email");
      hasError = true;
    } else if (!emailRegex.test(trimmed)) {
      setEmailError("Некорректный формат email");
      hasError = true;
    } else if (trimmed.toLowerCase() === me.email.toLowerCase()) {
      setEmailError("Новый email совпадает с текущим");
      hasError = true;
    }
    if (!emailPassword) {
      setEmailPasswordError("Введите текущий пароль");
      hasError = true;
    }
    if (hasError) return;

    try {
      await changeEmail({
        email: trimmed.toLowerCase(),
        current_password: emailPassword,
      }).unwrap();
      setEmailPassword("");
      setEmailFeedback({ type: "success", text: "Email обновлён" });
      refetch();
    } catch (err: unknown) {
      const status =
        typeof err === "object" && err !== null && "status" in err ? err.status : undefined;
      if (status === 409) {
        setEmailFeedback({ type: "error", text: "Этот email уже занят" });
      } else if (status === 400) {
        setEmailFeedback({ type: "error", text: "Проверьте email и пароль" });
      } else {
        setEmailFeedback({
          type: "error",
          text: getApiErrorMessage(err, "Не удалось сменить email"),
        });
      }
    }
  };

  const handleCancelEmail = () => {
    setNewEmail(me?.email ?? "");
    setEmailPassword("");
    setEmailError("");
    setEmailPasswordError("");
    setEmailFeedback(null);
  };

  // ---- Сменить пароль ----
  const handleChangePassword = async () => {
    setPasswordFeedback(null);
    if (!currentPassword || !newPassword) {
      setPasswordFeedback({ type: "error", text: "Заполните текущий и новый пароль" });
      return;
    }
    const len = passwordByteLength(newPassword);
    if (len < 8 || len > 72) {
      setPasswordFeedback({ type: "error", text: "Новый пароль должен быть от 8 до 72 байт" });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordFeedback({ type: "error", text: "Новые пароли не совпадают" });
      return;
    }
    try {
      await changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      }).unwrap();
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      setPwdOpen(false);
      setPasswordFeedback({ type: "success", text: "Пароль обновлён" });
    } catch (err: unknown) {
      const status =
        typeof err === "object" && err !== null && "status" in err ? err.status : undefined;
      setPasswordFeedback({
        type: "error",
        text:
          status === 400
            ? "Текущий пароль неверен"
            : getApiErrorMessage(err, "Не удалось сменить пароль"),
      });
    }
  };

  const handleCancelPassword = () => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmNewPassword("");
    setPasswordFeedback(null);
    setPwdOpen(false);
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

  const initials = `${firstName?.[0] ?? ""}${lastName?.[0] ?? ""}`.toUpperCase() || "??";
  const fullName = [firstName, lastName].filter(Boolean).join(" ") || "Без имени";

  return (
    <S.PageWrapper>
      <S.Container>
        <S.PageHeader>
          <span>ЛИЧНОЕ ПРОСТРАНСТВО</span>
          <h1>Профиль и настройки</h1>
          <p>Сделайте DotDream по-настоящему своим.</p>
        </S.PageHeader>

        <S.ContentGrid>
          {/* ЛЕВАЯ КОЛОНКА */}
          <S.ProfileCard>
            <S.AvatarWrapper>
              {me.avatar_url ? (
                <img
                  src={me.avatar_url}
                  alt={`Аватар ${fullName}`}
                  style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "50%" }}
                />
              ) : (
                <div className="avatar" aria-hidden="true">
                  {initials}
                </div>
              )}

              <button
                type="button"
                className="edit-icon"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Изменить аватар"
                disabled={avatarUploading}
                style={{ padding: 0, border: "none" }}
              >
                <CameraIcon />
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => handleAvatarFile(e.target.files?.[0] ?? null)}
                style={{ display: "none" }}
              />
            </S.AvatarWrapper>

            <S.ProfileName>{fullName}</S.ProfileName>
            <S.ProfileEmail>{me.email}</S.ProfileEmail>

            <S.ChangePhotoBtn
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={avatarUploading}
            >
              {avatarUploading ? "Загрузка…" : "Изменить фото"}
            </S.ChangePhotoBtn>

            {avatarError && (
              <div role="alert" style={{ color: "#ef4444", fontSize: 13, marginTop: 8 }}>
                {avatarError}
              </div>
            )}

            <S.Divider />

            {/* Только реальные данные */}
            <S.DreamingSince>
              <SparklesIcon />
              <div>
                <strong>
                  В Dot с{" "}
                  {me.created_at
                    ? new Date(me.created_at).toLocaleDateString("ru-RU", {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })
                    : "недавно"}
                </strong>
              </div>
            </S.DreamingSince>
          </S.ProfileCard>

          {/* ПРАВАЯ КОЛОНКА */}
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
              <S.Section>
                <h3>Тарифы и подписка</h3>
                <p>
                  Выберите, как вы хотите использовать Dot. Начните бесплатно — первая мечта с ИИ
                  уже доступна.
                </p>

                {/* --- Блок "Первая мечта бесплатно" --- */}
                <div
                  style={{
                    background: "#f9f5ff",
                    border: "1px solid #e9d5ff",
                    borderRadius: 12,
                    padding: "16px 20px",
                    margin: "24px 0",
                    display: "flex",
                    alignItems: "flex-start",
                    gap: 12,
                  }}
                >
                  <span style={{ fontSize: 24 }}>✨</span>
                  <div>
                    <strong style={{ display: "block", marginBottom: 4 }}>
                      Первая мечта с ИИ — бесплатно
                    </strong>
                    <span style={{ fontSize: 13, color: "var(--body)" }}>
                      Попробуйте, как ИИ помогает строить шаги к мечте. Дальше — по подписке.
                    </span>
                  </div>
                </div>

                {/* --- Карточки тарифов --- */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 16,
                    marginBottom: 24,
                  }}
                >
                  {/* Free */}
                  <div
                    style={{
                      border: "1px solid var(--border)",
                      borderRadius: 12,
                      padding: 20,
                      display: "flex",
                      flexDirection: "column",
                      gap: 12,
                    }}
                  >
                    <div>
                      <strong style={{ fontSize: 16 }}>Free</strong>
                      <span
                        style={{
                          display: "block",
                          fontSize: 12,
                          color: "var(--body)",
                          marginTop: 2,
                        }}
                      >
                        {me.subscription_status === "pro" ? "Бесплатный тариф" : "Текущий план"}
                      </span>
                    </div>
                    <ul
                      style={{
                        listStyle: "none",
                        padding: 0,
                        margin: 0,
                        fontSize: 13,
                        color: "var(--body)",
                        display: "flex",
                        flexDirection: "column",
                        gap: 6,
                      }}
                    >
                      <li>✅ ИИ-чат для одной мечты</li>
                      <li>✅ Неограниченное число мечт вручную</li>
                      <li>✅ Базовые привычки</li>
                    </ul>
                    <button
                      type="button"
                      disabled
                      style={{
                        marginTop: "auto",
                        background: "#f3f4f6",
                        color: "#9ca3af",
                        border: "none",
                        borderRadius: 8,
                        padding: "10px 16px",
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: "not-allowed",
                      }}
                    >
                      Текущий план
                    </button>
                  </div>

                  {/* Pro */}
                  <div
                    style={{
                      border: "1px solid var(--border)",
                      borderRadius: 12,
                      padding: 20,
                      display: "flex",
                      flexDirection: "column",
                      gap: 12,
                      position: "relative",
                      opacity: me.subscription_status === "pro" ? 1 : 0.7,
                    }}
                  >
                    <span
                      style={{
                        position: "absolute",
                        top: -10,
                        right: 12,
                        background: "var(--purple)",
                        color: "white",
                        fontSize: 10,
                        fontWeight: 700,
                        padding: "2px 8px",
                        borderRadius: 10,
                        textTransform: "uppercase",
                      }}
                    >
                      {me.subscription_status === "pro" ? "Активен" : "Скоро"}
                    </span>
                    <div>
                      <strong style={{ fontSize: 16 }}>Pro</strong>
                      <span
                        style={{
                          display: "block",
                          fontSize: 12,
                          color: "var(--body)",
                          marginTop: 2,
                        }}
                      >
                        Для серьёзных целей
                      </span>
                    </div>
                    <ul
                      style={{
                        listStyle: "none",
                        padding: 0,
                        margin: 0,
                        fontSize: 13,
                        color: "var(--body)",
                        display: "flex",
                        flexDirection: "column",
                        gap: 6,
                      }}
                    >
                      <li>✨ Безлимитные мечты с ИИ</li>
                      <li>📊 Расширенная аналитика</li>
                      <li>💬 Приоритетная поддержка</li>
                    </ul>
                    <button
                      type="button"
                      disabled
                      style={{
                        marginTop: "auto",
                        background: "#f3f4f6",
                        color: "#9ca3af",
                        border: "none",
                        borderRadius: 8,
                        padding: "10px 16px",
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: "not-allowed",
                      }}
                    >
                      {me.subscription_status === "pro" ? "Текущий план" : "Скоро"}
                    </button>
                  </div>
                </div>

                {/* --- Подвал --- */}
                <div
                  style={{
                    textAlign: "center",
                    fontSize: 13,
                    color: "var(--body)",
                    padding: "16px 0",
                    borderTop: "1px solid var(--border)",
                  }}
                >
                  🔒 Сейчас подписка недоступна. Мы работаем над этим — скоро всё будет!
                  <div style={{ fontSize: 11, color: "#9ca3af", marginTop: 4 }}>
                    Оплата пока не подключена
                  </div>
                </div>
              </S.Section>
            ) : (
              <>
                {/* ====== ИМЯ ====== */}
                <S.Section>
                  <h3>Личные данные</h3>
                  <p>Обновите, как отображаются ваше имя и почта.</p>

                  <S.FormRow>
                    <S.InputGroup>
                      <label htmlFor={firstNameId}>Имя</label>
                      <input
                        type="text"
                        id={firstNameId}
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        autoComplete="given-name"
                      />
                    </S.InputGroup>
                    <S.InputGroup>
                      <label htmlFor={lastNameId}>Фамилия</label>
                      <input
                        type="text"
                        id={lastNameId}
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        autoComplete="family-name"
                      />
                    </S.InputGroup>
                  </S.FormRow>

                  {nameFeedback && (
                    <div
                      role="alert"
                      style={{
                        color: nameFeedback.type === "error" ? "#ef4444" : "#22c55e",
                        fontSize: 13,
                        marginBottom: 12,
                      }}
                    >
                      {nameFeedback.text}
                    </div>
                  )}

                  <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                    <S.SaveButton
                      type="button"
                      onClick={handleSaveProfile}
                      disabled={savingProfile || !hasNameChanges}
                    >
                      {savingProfile ? "Сохранение…" : "Сохранить имя"}
                    </S.SaveButton>
                    {hasNameChanges && (
                      <button
                        type="button"
                        onClick={handleCancelName}
                        style={{
                          background: "none",
                          border: "none",
                          color: "var(--purple)",
                          fontWeight: 600,
                          cursor: "pointer",
                          padding: "8px 4px",
                          fontSize: 14,
                        }}
                      >
                        Отмена
                      </button>
                    )}
                  </div>
                </S.Section>

                {/* ====== EMAIL ====== */}
                <S.Section>
                  <h3>Смена email</h3>
                  <p>Для подтверждения изменений нужен текущий пароль.</p>

                  <S.FormRow>
                    <S.InputGroup>
                      <label htmlFor={newEmailId}>Новый email</label>
                      <input
                        type="email"
                        id={newEmailId}
                        value={newEmail}
                        onChange={(e) => {
                          setNewEmail(e.target.value);
                          if (emailError) setEmailError("");
                        }}
                        autoComplete="email"
                        aria-invalid={!!emailError}
                        aria-describedby={emailError ? emailFieldErrorId : undefined}
                      />
                      {emailError && (
                        <span
                          id={emailFieldErrorId}
                          role="alert"
                          style={{ color: "#ef4444", fontSize: 13 }}
                        >
                          {emailError}
                        </span>
                      )}
                    </S.InputGroup>
                    <S.InputGroup>
                      <label htmlFor={emailPasswordId}>Текущий пароль</label>
                      <input
                        type="password"
                        id={emailPasswordId}
                        value={emailPassword}
                        onChange={(e) => {
                          setEmailPassword(e.target.value);
                          if (emailPasswordError) setEmailPasswordError("");
                        }}
                        autoComplete="current-password"
                        aria-invalid={!!emailPasswordError}
                        aria-describedby={emailPasswordError ? emailPasswordErrorId : undefined}
                      />
                      {emailPasswordError && (
                        <span
                          id={emailPasswordErrorId}
                          role="alert"
                          style={{ color: "#ef4444", fontSize: 13 }}
                        >
                          {emailPasswordError}
                        </span>
                      )}
                    </S.InputGroup>
                  </S.FormRow>

                  {emailFeedback && (
                    <div
                      role="alert"
                      style={{
                        color: emailFeedback.type === "error" ? "#ef4444" : "#22c55e",
                        fontSize: 13,
                        marginBottom: 12,
                      }}
                    >
                      {emailFeedback.text}
                    </div>
                  )}

                  <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                    <S.SaveButton
                      type="button"
                      onClick={handleChangeEmail}
                      disabled={savingEmail || !hasEmailChanges}
                    >
                      {savingEmail ? "Сохранение…" : "Сменить email"}
                    </S.SaveButton>
                    {(hasEmailChanges || emailPassword) && (
                      <button
                        type="button"
                        onClick={handleCancelEmail}
                        style={{
                          background: "none",
                          border: "none",
                          color: "var(--purple)",
                          fontWeight: 600,
                          cursor: "pointer",
                          padding: "8px 4px",
                          fontSize: 14,
                        }}
                      >
                        Отмена
                      </button>
                    )}
                  </div>
                </S.Section>

                {/* ====== ПАРОЛЬ ====== */}
                <S.Section>
                  <h3>Пароль</h3>

                  <S.InputGroup>
                    <label htmlFor="password-placeholder">Текущий пароль</label>
                    <S.PasswordInputWrapper>
                      <input
                        type="text"
                        id="password-placeholder"
                        value="••••••••••••••••"
                        readOnly
                        style={{ letterSpacing: "2px" }}
                        aria-hidden="true"
                      />
                      <button
                        type="button"
                        className="change-link"
                        onClick={() => (pwdOpen ? handleCancelPassword() : setPwdOpen(true))}
                      >
                        {pwdOpen ? "Отмена" : "Изменить пароль"}
                      </button>
                    </S.PasswordInputWrapper>
                  </S.InputGroup>

                  {pwdOpen && (
                    <>
                      <S.InputGroup>
                        <label htmlFor="current-password">Текущий пароль</label>
                        <input
                          type="password"
                          id="current-password"
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          autoComplete="current-password"
                        />
                      </S.InputGroup>
                      <S.FormRow>
                        <S.InputGroup>
                          <label htmlFor="new-password">Новый пароль</label>
                          <input
                            type="password"
                            id="new-password"
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            autoComplete="new-password"
                          />
                        </S.InputGroup>
                        <S.InputGroup>
                          <label htmlFor="confirm-new-password">Повторите новый пароль</label>
                          <input
                            type="password"
                            id="confirm-new-password"
                            value={confirmNewPassword}
                            onChange={(e) => setConfirmNewPassword(e.target.value)}
                            autoComplete="new-password"
                          />
                        </S.InputGroup>
                      </S.FormRow>

                      {passwordFeedback && (
                        <div
                          role="alert"
                          style={{
                            color: passwordFeedback.type === "error" ? "#ef4444" : "#22c55e",
                            fontSize: 13,
                            marginBottom: 12,
                          }}
                        >
                          {passwordFeedback.text}
                        </div>
                      )}

                      <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                        <S.SaveButton
                          type="button"
                          onClick={handleChangePassword}
                          disabled={savingPassword}
                        >
                          {savingPassword ? "Сохранение…" : "Сменить пароль"}
                        </S.SaveButton>
                        <button
                          type="button"
                          onClick={handleCancelPassword}
                          style={{
                            background: "none",
                            border: "none",
                            color: "var(--purple)",
                            fontWeight: 600,
                            cursor: "pointer",
                            padding: "8px 4px",
                            fontSize: 14,
                          }}
                        >
                          Отмена
                        </button>
                      </div>
                    </>
                  )}
                </S.Section>

                {/* ====== УВЕДОМЛЕНИЯ (локально) ====== */}
                <S.Section style={{ borderBottom: "none" }}>
                  <h3>Уведомления</h3>
                  <p>Выберите, какие напоминания вы хотите получать.</p>

                  <S.NotificationRow>
                    <div>
                      <h4>Ежедневные отметки</h4>
                      <p>Короткое напоминание о плане на сегодня.</p>
                    </div>
                    <S.ToggleSwitch>
                      <input
                        type="checkbox"
                        checked={dailyCheckIns}
                        onChange={() => setDailyCheckIns(!dailyCheckIns)}
                      />
                      <span></span>
                    </S.ToggleSwitch>
                  </S.NotificationRow>

                  <S.NotificationRow>
                    <div>
                      <h4>Еженедельный итог</h4>
                      <p>Воскресный обзор вашего прогресса.</p>
                    </div>
                    <S.ToggleSwitch>
                      <input
                        type="checkbox"
                        checked={weeklyReflection}
                        onChange={() => setWeeklyReflection(!weeklyReflection)}
                      />
                      <span></span>
                    </S.ToggleSwitch>
                  </S.NotificationRow>

                  <S.NotificationRow>
                    <div>
                      <h4>Корректировка плана</h4>
                      <p>Когда Dot замечает, что план можно улучшить.</p>
                    </div>
                    <S.ToggleSwitch>
                      <input
                        type="checkbox"
                        checked={planAdjustments}
                        onChange={() => setPlanAdjustments(!planAdjustments)}
                      />
                      <span></span>
                    </S.ToggleSwitch>
                  </S.NotificationRow>
                </S.Section>
              </>
            )}
          </S.SettingsCard>
        </S.ContentGrid>
      </S.Container>
    </S.PageWrapper>
  );
};

export default ProfilePage;
