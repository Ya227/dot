import React, { useId, useState, FormEvent } from "react";

import { Link, useNavigate } from "react-router-dom";

import * as S from "../../features/auth/auth.styles";
import { useRegisterMutation, setAccessToken } from "../../services/authApi";
import { getApiErrorMessage } from "../../services/dreamsApi";

const emailRegex = /^\S+@\S+\.\S+$/;

const passwordByteLength = (s: string) => new TextEncoder().encode(s).length;

export const RegisterPage = () => {
  const navigate = useNavigate();
  const [register, { isLoading }] = useRegisterMutation();

  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [fieldErrors, setFieldErrors] = useState<{
    email?: string;
    password?: string;
    confirmPassword?: string;
  }>({});
  const [formError, setFormError] = useState<string>("");

  const emailId = useId();
  const passwordId = useId();
  const confirmPasswordId = useId();
  const emailErrorId = useId();
  const passwordErrorId = useId();
  const confirmErrorId = useId();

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
    } else {
      const len = passwordByteLength(formData.password);
      if (len < 8 || len > 72) {
        errors.password = "Пароль должен быть от 8 до 72 байт";
      }
    }

    if (!formData.confirmPassword) {
      errors.confirmPassword = "Повторите пароль";
    } else if (formData.password !== formData.confirmPassword) {
      errors.confirmPassword = "Пароли не совпадают";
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
      const data = await register({
        email: formData.email.trim().toLowerCase(),
        password: formData.password,
        first_name: formData.firstName.trim() || undefined,
        last_name: formData.lastName.trim() || undefined,
      }).unwrap();

      setAccessToken(data.token);
      navigate("/dashboard");
    } catch (err: unknown) {
      const status =
        typeof err === "object" && err !== null && "status" in err ? err.status : undefined;

      if (status === 409) {
        setFormError("Этот email уже зарегистрирован");
      } else if (status === 400) {
        setFormError(getApiErrorMessage(err, "Проверьте правильность заполнения полей"));
      } else {
        setFormError(getApiErrorMessage(err, "Не удалось зарегистрироваться"));
      }
    }
  };

  return (
    <S.PageWrapper>
      <S.GlowOne />
      <S.GlowTwo />

      <S.FormCard>
        <S.Header>
          <h1>Создать аккаунт</h1>
          <p>Начните свой путь к мечте вместе с Dot</p>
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
            <label htmlFor="firstName">Имя</label>
            <input
              type="text"
              id="firstName"
              name="firstName"
              placeholder="Анна"
              value={formData.firstName}
              onChange={handleChange}
              autoComplete="given-name"
            />
          </S.InputGroup>

          <S.InputGroup>
            <label htmlFor="lastName">Фамилия</label>
            <input
              type="text"
              id="lastName"
              name="lastName"
              placeholder="Иванова"
              value={formData.lastName}
              onChange={handleChange}
              autoComplete="family-name"
            />
          </S.InputGroup>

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
              placeholder="Минимум 8 символов"
              value={formData.password}
              onChange={handleChange}
              autoComplete="new-password"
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

          <S.InputGroup>
            <label htmlFor={confirmPasswordId}>Повторите пароль</label>
            <input
              type="password"
              id={confirmPasswordId}
              name="confirmPassword"
              placeholder="Еще раз пароль"
              value={formData.confirmPassword}
              onChange={handleChange}
              autoComplete="new-password"
              required
              aria-invalid={!!fieldErrors.confirmPassword}
              aria-describedby={fieldErrors.confirmPassword ? confirmErrorId : undefined}
            />
            {fieldErrors.confirmPassword && (
              <span id={confirmErrorId} role="alert" style={{ color: "#ef4444", fontSize: 13 }}>
                {fieldErrors.confirmPassword}
              </span>
            )}
          </S.InputGroup>

          <S.SubmitButton type="submit" disabled={isLoading}>
            {isLoading ? "Регистрация..." : "Зарегистрироваться"}
          </S.SubmitButton>
        </form>

        <S.FooterText>
          Уже есть аккаунт? <Link to="/login">Войти</Link>
        </S.FooterText>
      </S.FormCard>
    </S.PageWrapper>
  );
};

export default RegisterPage;
