import "@testing-library/jest-dom/jest-globals";
import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";

if (!HTMLFormElement.prototype.requestSubmit) {
  HTMLFormElement.prototype.requestSubmit = function () {
    this.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
  };
}

import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { LoginPage } from "../../src/pages/login/LoginPage";
import { mockNavigate, createAuthApiMock } from "../mocks/api";

const mockApi = createAuthApiMock();

jest.mock("../../src/services/authApi", () => ({
  useLoginMutation: () => mockApi.useLoginMutation(),
  setAccessToken: (...args: unknown[]) => mockApi.setAccessToken(...args),
}));

jest.mock("../../src/services/dreamsApi", () => ({
  getApiErrorMessage: (_err: unknown, fallback: string) => fallback,
}));

jest.mock("react-router-dom", () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => (
    <a href={to}>{children}</a>
  ),
  useNavigate: () => mockNavigate,
}));

const setupMocks = (loginImpl = jest.fn()) => {
  mockApi.useLoginMutation.mockReturnValue([loginImpl, { isLoading: false }]);
  return loginImpl;
};

beforeEach(() => {
  mockNavigate.mockClear();
  mockApi.setAccessToken.mockClear();
  setupMocks();
});

afterEach(() => {
  jest.clearAllMocks();
});

describe("LoginPage", () => {
  it("рендерит заголовок и поля", () => {
    render(<LoginPage />);
    expect(screen.getByText("Войдите в аккаунт")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByLabelText("Пароль")).toBeInTheDocument();
  });

  it("показывает ошибки валидации при пустой отправке", async () => {
    render(<LoginPage />);
    await userEvent.click(screen.getByRole("button", { name: "Войти" }));
    expect(await screen.findByText("Введите email")).toBeInTheDocument();
    expect(await screen.findByText("Введите пароль")).toBeInTheDocument();
  });

  it("показывает ошибку формата email", async () => {
    render(<LoginPage />);
    await userEvent.type(screen.getByLabelText("Email"), "not-email");
    await userEvent.type(screen.getByLabelText("Пароль"), "secret");
    await userEvent.click(screen.getByRole("button", { name: "Войти" }));
    expect(
      await screen.findByText("Некорректный формат email")
    ).toBeInTheDocument();
  });

  it("успешный вход: вызывает login, сохраняет токен и редиректит", async () => {
    const login = jest.fn().mockReturnValue({
      unwrap: () => Promise.resolve({ token: "abc123" }),
    });
    setupMocks(login);

    render(<LoginPage />);
    await userEvent.type(screen.getByLabelText("Email"), "user@example.com");
    await userEvent.type(screen.getByLabelText("Пароль"), "secret123");
    await userEvent.click(screen.getByRole("button", { name: "Войти" }));

    await waitFor(() => {
      expect(login).toHaveBeenCalledWith({
        email: "user@example.com",
        password: "secret123",
      });
    });
    expect(mockApi.setAccessToken).toHaveBeenCalledWith("abc123");
    expect(mockNavigate).toHaveBeenCalledWith("/dashboard");
  });

  it("нормализует email (trim + lowercase)", async () => {
    const login = jest.fn().mockReturnValue({
      unwrap: () => Promise.resolve({ token: "t" }),
    });
    setupMocks(login);

    render(<LoginPage />);
    await userEvent.type(screen.getByLabelText("Email"), "  USER@Example.COM  ");
    await userEvent.type(screen.getByLabelText("Пароль"), "secret123");
    await userEvent.click(screen.getByRole("button", { name: "Войти" }));

    await waitFor(() => {
      expect(login).toHaveBeenCalledWith({
        email: "user@example.com",
        password: "secret123",
      });
    });
  });

  it("показывает 'Неверный email или пароль' при 401", async () => {
    const login = jest.fn().mockReturnValue({
      unwrap: () => Promise.reject({ status: 401 }),
    });
    setupMocks(login);

    render(<LoginPage />);
    await userEvent.type(screen.getByLabelText("Email"), "user@example.com");
    await userEvent.type(screen.getByLabelText("Пароль"), "wrong");
    await userEvent.click(screen.getByRole("button", { name: "Войти" }));

    expect(
      await screen.findByText("Неверный email или пароль")
    ).toBeInTheDocument();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it("показывает fallback-ошибку при неизвестной ошибке", async () => {
    const login = jest.fn().mockReturnValue({
      unwrap: () => Promise.reject({ status: 500 }),
    });
    setupMocks(login);

    render(<LoginPage />);
    await userEvent.type(screen.getByLabelText("Email"), "user@example.com");
    await userEvent.type(screen.getByLabelText("Пароль"), "secret123");
    await userEvent.click(screen.getByRole("button", { name: "Войти" }));

    expect(await screen.findByText("Не удалось войти")).toBeInTheDocument();
  });

  it("очищает ошибку поля при вводе", async () => {
    render(<LoginPage />);
    await userEvent.click(screen.getByRole("button", { name: "Войти" }));
    expect(await screen.findByText("Введите email")).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText("Email"), "a@b.co");
    expect(screen.queryByText("Введите email")).not.toBeInTheDocument();
  });

  it("показывает состояние загрузки на кнопке", () => {
    mockApi.useLoginMutation.mockReturnValue([jest.fn(), { isLoading: true }]);
    render(<LoginPage />);
    expect(screen.getByRole("button", { name: "Вход..." })).toBeDisabled();
  });

  it("рендерит ссылку на регистрацию", () => {
    render(<LoginPage />);
    const link = screen.getByRole("link", { name: /Зарегистрироваться/i });
    expect(link).toHaveAttribute("href", "/registration");
  });
});