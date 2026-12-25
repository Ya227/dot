import React, { useState } from "react";

import { Feedback, FormFeedback } from "./FormFeedback";
import * as S from "./ProfilePage.styles";
import { getApiErrorMessage } from "../../services/apiError";
import { useChangePasswordMutation } from "../../services/authApi";
const passwordByteLength = (s: string) => new TextEncoder().encode(s).length;

export function usePasswordForm() {
  const [changePassword, { isLoading: savingPassword }] = useChangePasswordMutation();
  const [pwdOpen, setPwdOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [passwordFeedback, setPasswordFeedback] = useState<Feedback>(null);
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

  return {
    pwdOpen,
    setPwdOpen,
    currentPassword,
    setCurrentPassword,
    newPassword,
    setNewPassword,
    confirmNewPassword,
    setConfirmNewPassword,
    passwordFeedback,
    handleChangePassword,
    handleCancelPassword,
    savingPassword,
  };
}
export function PasswordForm({
  pwdOpen,
  setPwdOpen,
  currentPassword,
  setCurrentPassword,
  newPassword,
  setNewPassword,
  confirmNewPassword,
  setConfirmNewPassword,
  passwordFeedback,
  handleChangePassword,
  handleCancelPassword,
  savingPassword,
}: ReturnType<typeof usePasswordForm>) {
  return (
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

      <FormFeedback feedback={passwordFeedback} />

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

          <S.Actions>
            <S.SaveButton type="button" onClick={handleChangePassword} disabled={savingPassword}>
              {savingPassword ? "Сохранение…" : "Сменить пароль"}
            </S.SaveButton>
            <S.CancelButton type="button" onClick={handleCancelPassword}>
              Отмена
            </S.CancelButton>
          </S.Actions>
        </>
      )}
    </S.Section>
  );
}
