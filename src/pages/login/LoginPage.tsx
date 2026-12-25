import React, { useId, useState, FormEvent } from "react";

import { Link, useNavigate } from "react-router-dom";

import * as S from "../../features/auth/auth.styles";
import { useLoginMutation, setAccessToken } from "../../services/authApi";
import { getApiErrorMessage } from "../../services/dreamsApi";

const emailRegex = /^\S+@\S+\.\S+$/;

export const LoginPage = () => {
  const navigate = useNavigate();
  const [login, { isLoading }] = useLoginMutation();
  const [formData, setFormData] = useState({ email: "", password: "" });
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string>("");

  const emailId = useId();
  const passwordId = useId();
  const emailErrorId = useId();
  const passwordErrorId = useId();

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name as keyof typeof fieldErrors]) {
      setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
    }
    if (formError) setFormError("");
  };

  const validate = () => {
    const errors: typeof fieldErrors = {};
    if (!formData.email.trim()) {
      errors.email = "Введите email";
    } else if (!emailRegex.test(formData.email.trim())) {
      errors.email = "Некорректный формат email";
    }
    if (!formData.password) {
      errors.password = "Введите пароль";
    }
    return errors;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError("");

    const errors = validate();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});

    try {
      const data = await login({
        email: formData.email.trim().toLowerCase(),
        password: formData.password,
      }).unwrap();

      setAccessToken(data.token);
      navigate("/dashboard");
    } catch (err: unknown) {
      const status =
        typeof err === "object" && err !== null && "status" in err ? err.status : undefined;

      if (status === 401) {
        setFormError("Неверный email или пароль");
      } else {
        setFormError(getApiErrorMessage(err, "Не удалось войти"));
      }
    }
  };

  return (
    <S.PageWrapper>
      <S.GlowOne />
      <S.GlowTwo />

      <S.FormCard>
        <S.Header>
          <h1>Войдите в аккаунт</h1>
        </S.Header>

        {formError && (
          <S.ErrorMessage role="alert" aria-live="assertive">
            {formError}
          </S.ErrorMessage>
        )}

        <form
          onSubmit={handleSubmit}
          noValidate
          style={{ display: "flex", flexDirection: "column", gap: "20px" }}
        >
          <S.InputGroup>
            <label htmlFor={emailId}>Email</label>
            <input
              type="email"
              id={emailId}
              name="email"
              placeholder="you@example.com"
              value={formData.email}
              onChange={handleChange}
              autoComplete="email"
              required
              aria-invalid={!!fieldErrors.email}
              aria-describedby={fieldErrors.email ? emailErrorId : undefined}
            />
            {fieldErrors.email && (
              <span id={emailErrorId} role="alert" style={{ color: "#ef4444", fontSize: 13 }}>
                {fieldErrors.email}
              </span>
            )}
          </S.InputGroup>

          <S.InputGroup>
            <label htmlFor={passwordId}>Пароль</label>
            <input
              type="password"
              id={passwordId}
              name="password"
              placeholder="Ваш пароль"
              value={formData.password}
              onChange={handleChange}
              autoComplete="current-password"
              required
              aria-invalid={!!fieldErrors.password}
              aria-describedby={fieldErrors.password ? passwordErrorId : undefined}
            />
            {fieldErrors.password && (
              <span id={passwordErrorId} role="alert" style={{ color: "#ef4444", fontSize: 13 }}>
                {fieldErrors.password}
              </span>
            )}
          </S.InputGroup>

          <S.SubmitButton type="submit" disabled={isLoading}>
            {isLoading ? "Вход..." : "Войти"}
          </S.SubmitButton>
        </form>

        <S.FooterText>
          Нет аккаунта? <Link to="/registration">Зарегистрироваться</Link>
        </S.FooterText>
      </S.FormCard>
    </S.PageWrapper>
  );
};

export default LoginPage;
