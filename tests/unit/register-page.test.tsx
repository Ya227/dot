import "@testing-library/jest-dom/jest-globals";
import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { TextEncoder, TextDecoder } from "node:util";

if (typeof global.TextEncoder === "undefined") {
  global.TextEncoder = TextEncoder;
  global.TextDecoder = TextDecoder;
}

if (!HTMLFormElement.prototype.requestSubmit) {
  HTMLFormElement.prototype.requestSubmit = function () {
    this.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
  };
}

import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { RegisterPage } from "../../src/pages/registration/RegisterPage";
import { mockNavigate, createAuthApiMock } from "../mocks/api";

const mockApi = createAuthApiMock();

jest.mock("../../src/services/authApi", () => ({
  useRegisterMutation: () => mockApi.useRegisterMutation(),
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

const setupMocks = (registerImpl = jest.fn()) => {
  mockApi.useRegisterMutation.mockReturnValue([registerImpl, { isLoading: false }]);
  return registerImpl;
};

beforeEach(() => {
  mockNavigate.mockClear();
  mockApi.setAccessToken.mockClear();
  setupMocks();
});

afterEach(() => {
  jest.clearAllMocks();
});

describe("RegisterPage", () => {
  it("рендерит заголовок и поля", () => {
    render(<RegisterPage />);
    expect(screen.getByText("Создать аккаунт")).toBeInTheDocument();
    expect(screen.getByLabelText("Имя")).toBeInTheDocument();
    expect(screen.getByLabelText("Фамилия")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByLabelText("Пароль")).toBeInTheDocument();
    expect(screen.getByLabelText("Повторите пароль")).toBeInTheDocument();
  });

  it("показывает ошибки валидации при пустой отправке", async () => {
    render(<RegisterPage />);
    await userEvent.click(
      screen.getByRole("button", { name: "Зарегистрироваться" })
    );
    const alerts = await screen.findAllByRole("alert");
    const texts = alerts.map((el) => el.textContent);
    expect(texts).toEqual(
      expect.arrayContaining([
        "Введите email",
        "Введите пароль",
        "Повторите пароль",
      ])
    );
  });

  it("валидирует формат email", async () => {
    render(<RegisterPage />);
    await userEvent.type(screen.getByLabelText("Email"), "bad-email");
    await userEvent.type(screen.getByLabelText("Пароль"), "password123");
    await userEvent.type(
      screen.getByLabelText("Повторите пароль"),
      "password123"
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Зарегистрироваться" })
    );
    expect(
      await screen.findByText("Некорректный формат email")
    ).toBeInTheDocument();
  });

  it("валидирует длину пароля (меньше 8 байт)", async () => {
    render(<RegisterPage />);
    await userEvent.type(screen.getByLabelText("Email"), "a@b.co");
    await userEvent.type(screen.getByLabelText("Пароль"), "short");
    await userEvent.type(screen.getByLabelText("Повторите пароль"), "short");
    await userEvent.click(
      screen.getByRole("button", { name: "Зарегистрироваться" })
    );
    expect(
      await screen.findByText("Пароль должен быть от 8 до 72 байт")
    ).toBeInTheDocument();
  });

  it("валидирует несовпадение паролей", async () => {
    render(<RegisterPage />);
    await userEvent.type(screen.getByLabelText("Email"), "a@b.co");
    await userEvent.type(screen.getByLabelText("Пароль"), "password123");
    await userEvent.type(
      screen.getByLabelText("Повторите пароль"),
      "different123"
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Зарегистрироваться" })
    );
    expect(
      await screen.findByText("Пароли не совпадают")
    ).toBeInTheDocument();
  });

  it("успешная регистрация: вызывает register, сохраняет токен и редиректит", async () => {
    const register = jest.fn().mockReturnValue({
      unwrap: () => Promise.resolve({ token: "newtoken" }),
    });
    setupMocks(register);

    render(<RegisterPage />);
    await userEvent.type(screen.getByLabelText("Имя"), "Анна");
    await userEvent.type(screen.getByLabelText("Фамилия"), "Иванова");
    await userEvent.type(screen.getByLabelText("Email"), "anna@example.com");
    await userEvent.type(screen.getByLabelText("Пароль"), "password123");
    await userEvent.type(
      screen.getByLabelText("Повторите пароль"),
      "password123"
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Зарегистрироваться" })
    );

    await waitFor(() => {
      expect(register).toHaveBeenCalledWith({
        email: "anna@example.com",
        password: "password123",
        first_name: "Анна",
        last_name: "Иванова",
      });
    });
    expect(mockApi.setAccessToken).toHaveBeenCalledWith("newtoken");
    expect(mockNavigate).toHaveBeenCalledWith("/dashboard");
  });

  it("отправляет undefined для пустых имени/фамилии", async () => {
    const register = jest.fn().mockReturnValue({
      unwrap: () => Promise.resolve({ token: "t" }),
    });
    setupMocks(register);

    render(<RegisterPage />);
    await userEvent.type(screen.getByLabelText("Email"), "a@b.co");
    await userEvent.type(screen.getByLabelText("Пароль"), "password123");
    await userEvent.type(
      screen.getByLabelText("Повторите пароль"),
      "password123"
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Зарегистрироваться" })
    );

    await waitFor(() => {
      expect(register).toHaveBeenCalledWith({
        email: "a@b.co",
        password: "password123",
        first_name: undefined,
        last_name: undefined,
      });
    });
  });

  it("показывает 'Этот email уже зарегистрирован' при 409", async () => {
    const register = jest.fn().mockReturnValue({
      unwrap: () => Promise.reject({ status: 409 }),
    });
    setupMocks(register);

    render(<RegisterPage />);
    await userEvent.type(screen.getByLabelText("Email"), "taken@example.com");
    await userEvent.type(screen.getByLabelText("Пароль"), "password123");
    await userEvent.type(
      screen.getByLabelText("Повторите пароль"),
      "password123"
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Зарегистрироваться" })
    );

    expect(
      await screen.findByText("Этот email уже зарегистрирован")
    ).toBeInTheDocument();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it("показывает fallback-ошибку при 500", async () => {
    const register = jest.fn().mockReturnValue({
      unwrap: () => Promise.reject({ status: 500 }),
    });
    setupMocks(register);

    render(<RegisterPage />);
    await userEvent.type(screen.getByLabelText("Email"), "a@b.co");
    await userEvent.type(screen.getByLabelText("Пароль"), "password123");
    await userEvent.type(
      screen.getByLabelText("Повторите пароль"),
      "password123"
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Зарегистрироваться" })
    );

    expect(
      await screen.findByText("Не удалось зарегистрироваться")
    ).toBeInTheDocument();
  });

  it("показывает состояние загрузки на кнопке", () => {
    mockApi.useRegisterMutation.mockReturnValue([jest.fn(), { isLoading: true }]);
    render(<RegisterPage />);
    expect(
      screen.getByRole("button", { name: "Регистрация..." })
    ).toBeDisabled();
  });

  it("рендерит ссылку на вход", () => {
    render(<RegisterPage />);
    const link = screen.getByRole("link", { name: /Войти/i });
    expect(link).toHaveAttribute("href", "/login");
  });
});