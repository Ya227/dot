import React, { useState, useEffect, useId } from "react";

import { Feedback, FormFeedback } from "./FormFeedback";
import * as S from "./ProfilePage.styles";
import { getApiErrorMessage } from "../../services/apiError";
import { useChangeEmailMutation, User } from "../../services/authApi";
const emailRegex = /^\S+@\S+\.\S+$/;

export function useEmailForm(me: User | undefined, refetch: () => void) {
  const [changeEmail, { isLoading: savingEmail }] = useChangeEmailMutation();
  const [newEmail, setNewEmail] = useState("");
  const [emailPassword, setEmailPassword] = useState("");
  const [emailError, setEmailError] = useState<string>("");
  const [emailPasswordError, setEmailPasswordError] = useState<string>("");
  const [emailFeedback, setEmailFeedback] = useState<Feedback>(null);
  useEffect(() => {
    if (me) {
      setNewEmail(me.email);
    }
  }, [me?.email]);
  const hasEmailChanges = !!me && newEmail.trim().toLowerCase() !== me.email.toLowerCase();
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

  return {
    newEmail,
    setNewEmail,
    emailPassword,
    setEmailPassword,
    emailError,
    setEmailError,
    emailPasswordError,
    setEmailPasswordError,
    emailFeedback,
    handleChangeEmail,
    handleCancelEmail,
    savingEmail,
    hasEmailChanges,
  };
}
export function EmailForm({
  newEmail,
  setNewEmail,
  emailPassword,
  setEmailPassword,
  emailError,
  setEmailError,
  emailPasswordError,
  setEmailPasswordError,
  emailFeedback,
  handleChangeEmail,
  handleCancelEmail,
  savingEmail,
  hasEmailChanges,
}: ReturnType<typeof useEmailForm>) {
  const newEmailId = useId();
  const emailPasswordId = useId();
  const emailFieldErrorId = useId();
  const emailPasswordErrorId = useId();

  return (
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
            <S.FieldError id={emailFieldErrorId} role="alert">
              {emailError}
            </S.FieldError>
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
            <S.FieldError id={emailPasswordErrorId} role="alert">
              {emailPasswordError}
            </S.FieldError>
          )}
        </S.InputGroup>
      </S.FormRow>

      <FormFeedback feedback={emailFeedback} />

      <S.Actions>
        <S.SaveButton
          type="button"
          onClick={handleChangeEmail}
          disabled={savingEmail || !hasEmailChanges}
        >
          {savingEmail ? "Сохранение…" : "Сменить email"}
        </S.SaveButton>
        {(hasEmailChanges || emailPassword) && (
          <S.CancelButton type="button" onClick={handleCancelEmail}>
            Отмена
          </S.CancelButton>
        )}
      </S.Actions>
    </S.Section>
  );
}
