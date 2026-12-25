import "@testing-library/jest-dom/jest-globals";

if (typeof global.TextEncoder === "undefined") {
  global.TextEncoder = TextEncoder;
  global.TextDecoder = TextDecoder;
}

import { TextEncoder, TextDecoder } from "node:util";

import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ProfilePage } from "../../src/pages/profile/ProfilePage";
import { mockMe, createAuthApiMock } from "../mocks/api";

const mockApi = createAuthApiMock();
const mockLogout = jest.fn();
const mockClearSessionAndRedirect = jest.fn();

jest.mock("../../src/services/authApi", () => ({
  useLogoutMutation: () => [mockLogout, { isLoading: false }],
  clearSessionAndRedirect: () => mockClearSessionAndRedirect(),
  useGetMeQuery: () => mockApi.useGetMeQuery(),
  useUpdateProfileMutation: () => mockApi.useUpdateProfileMutation(),
  useChangeEmailMutation: () => mockApi.useChangeEmailMutation(),
  useChangePasswordMutation: () => mockApi.useChangePasswordMutation(),
}));

jest.mock("../../src/services/dreamsApi", () => ({
  getApiErrorMessage: (_err: unknown, fallback: string) => fallback,
}));

const setupDefaultMocks = () => {
  mockApi.useGetMeQuery.mockReturnValue({
    data: mockMe,
    isLoading: false,
    isError: false,
    refetch: jest.fn(),
  });
  mockApi.useUpdateProfileMutation.mockReturnValue([
    jest.fn().mockReturnValue({ unwrap: () => Promise.resolve({}) }),
    { isLoading: false },
  ]);
  mockApi.useChangeEmailMutation.mockReturnValue([
    jest.fn().mockReturnValue({ unwrap: () => Promise.resolve({}) }),
    { isLoading: false },
  ]);
  mockApi.useChangePasswordMutation.mockReturnValue([
    jest.fn().mockReturnValue({ unwrap: () => Promise.resolve({}) }),
    { isLoading: false },
  ]);
};

beforeEach(() => {
  setupDefaultMocks();
});

afterEach(() => {
  jest.clearAllMocks();
});

describe("Профиль пользователя", () => {
  it("завершает сеанс и открывает страницу входа по кнопке выхода", async () => {
    render(<ProfilePage />);
    await userEvent.click(screen.getByRole("button", { name: "Выйти из аккаунта" }));
    expect(mockLogout).toHaveBeenCalledTimes(1);
    expect(mockClearSessionAndRedirect).toHaveBeenCalledTimes(1);
  });

  it("показывает сообщение о загрузке профиля до получения данных", () => {
    mockApi.useGetMeQuery.mockReturnValue({
      data: undefined,
      isLoading: true,
      isError: false,
      refetch: jest.fn(),
    });
    render(<ProfilePage />);
    expect(screen.getByText(/Загрузка профиля/i)).toBeInTheDocument();
  });

  it("показывает ошибку и кнопку «Повторить» при сбое загрузки профиля", async () => {
    const refetch = jest.fn();
    mockApi.useGetMeQuery.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: true,
      refetch,
    });
    render(<ProfilePage />);
    expect(screen.getByText(/Не удалось загрузить профиль/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Повторить/i }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("показывает имя, адрес почты и дату регистрации", () => {
    render(<ProfilePage />);
    expect(screen.getByText("Иван Петров")).toBeInTheDocument();
    expect(screen.getAllByText("user@example.com").length).toBeGreaterThan(0);
    expect(screen.getByText(/В Dot с/i)).toBeInTheDocument();
  });

  it("показывает инициалы, если у пользователя нет фотографии", () => {
    render(<ProfilePage />);
    expect(screen.getByText("ИП")).toBeInTheDocument();
  });

  it("показывает «Без имени», если имя и фамилия пустые", () => {
    mockApi.useGetMeQuery.mockReturnValue({
      data: { ...mockMe, first_name: "", last_name: "" },
      isLoading: false,
      isError: false,
      refetch: jest.fn(),
    });
    render(<ProfilePage />);
    expect(screen.getByText("Без имени")).toBeInTheDocument();
  });

  it("открывает вкладку «Подписка»", async () => {
    render(<ProfilePage />);
    await userEvent.click(screen.getByRole("button", { name: "Подписка" }));
    expect(screen.getByText(/Тарифы и подписка/i)).toBeInTheDocument();
    expect(screen.getByText(/Первая мечта с ИИ — бесплатно/i)).toBeInTheDocument();
  });

  it("блокирует кнопку «Сохранить имя», пока нет изменений", () => {
    render(<ProfilePage />);
    expect(screen.getByRole("button", { name: /Сохранить имя/i })).toBeDisabled();
  });

  it("сохраняет новое имя и сообщает об успехе", async () => {
    const updateProfile = jest.fn().mockReturnValue({ unwrap: () => Promise.resolve({}) });
    mockApi.useUpdateProfileMutation.mockReturnValue([updateProfile, { isLoading: false }]);

    render(<ProfilePage />);
    const firstNameInput = screen.getByLabelText("Имя");
    await userEvent.clear(firstNameInput);
    await userEvent.type(firstNameInput, "Пётр");

    const saveBtn = screen.getByRole("button", { name: /Сохранить имя/i });
    expect(saveBtn).toBeEnabled();
    await userEvent.click(saveBtn);

    await waitFor(() => {
      expect(updateProfile).toHaveBeenCalledWith({
        first_name: "Пётр",
        last_name: "Петров",
      });
    });
    expect(await screen.findByText("Имя сохранено")).toBeInTheDocument();
  });

  it("показывает ошибку, если имя и фамилия пустые", async () => {
    render(<ProfilePage />);
    await userEvent.clear(screen.getByLabelText("Имя"));
    await userEvent.clear(screen.getByLabelText("Фамилия"));
    await userEvent.click(screen.getByRole("button", { name: /Сохранить имя/i }));
    expect(await screen.findByText(/Укажите хотя бы имя или фамилию/i)).toBeInTheDocument();
  });

  it("отменяет изменение имени по кнопке «Отмена»", async () => {
    render(<ProfilePage />);
    const firstNameInput = screen.getByLabelText("Имя") as HTMLInputElement;
    await userEvent.clear(firstNameInput);
    await userEvent.type(firstNameInput, "Пётр");

    await userEvent.click(screen.getByRole("button", { name: "Отмена" }));
    expect(firstNameInput.value).toBe("Иван");
  });

  it("сообщает о неверном формате электронной почты", async () => {
    render(<ProfilePage />);
    const emailInput = screen.getByLabelText(/Новый email/i);
    await userEvent.clear(emailInput);
    await userEvent.type(emailInput, "not-an-email");

    const emailPwdInput = document.querySelector('input[type="password"]') as HTMLInputElement;
    await userEvent.type(emailPwdInput, "secret123");

    await userEvent.click(screen.getByRole("button", { name: /Сменить email/i }));
    expect(await screen.findByText(/Некорректный формат email/i)).toBeInTheDocument();
  });

  it("требует текущий пароль для смены почты", async () => {
    render(<ProfilePage />);
    const emailInput = screen.getByLabelText(/Новый email/i);
    await userEvent.clear(emailInput);
    await userEvent.type(emailInput, "new@example.com");
    await userEvent.click(screen.getByRole("button", { name: /Сменить email/i }));
    expect(await screen.findByText(/Введите текущий пароль/i)).toBeInTheDocument();
  });

  it("сохраняет новый адрес почты", async () => {
    const changeEmail = jest.fn().mockReturnValue({ unwrap: () => Promise.resolve({}) });
    mockApi.useChangeEmailMutation.mockReturnValue([changeEmail, { isLoading: false }]);

    render(<ProfilePage />);
    const emailInput = screen.getByLabelText(/Новый email/i);
    await userEvent.clear(emailInput);
    await userEvent.type(emailInput, "new@example.com");

    const emailPwdInput = document.querySelector('input[type="password"]') as HTMLInputElement;
    await userEvent.type(emailPwdInput, "secret123");

    await userEvent.click(screen.getByRole("button", { name: /Сменить email/i }));

    await waitFor(() => {
      expect(changeEmail).toHaveBeenCalledWith({
        email: "new@example.com",
        current_password: "secret123",
      });
    });
    expect(await screen.findByText("Email обновлён")).toBeInTheDocument();
  });

  it("сообщает, что адрес почты уже занят, при ответе 409", async () => {
    const changeEmail = jest.fn().mockReturnValue({
      unwrap: () => Promise.reject({ status: 409 }),
    });
    mockApi.useChangeEmailMutation.mockReturnValue([changeEmail, { isLoading: false }]);

    render(<ProfilePage />);
    const emailInput = screen.getByLabelText(/Новый email/i);
    await userEvent.clear(emailInput);
    await userEvent.type(emailInput, "taken@example.com");

    const emailPwdInput = document.querySelector('input[type="password"]') as HTMLInputElement;
    await userEvent.type(emailPwdInput, "secret123");

    await userEvent.click(screen.getByRole("button", { name: /Сменить email/i }));
    expect(await screen.findByText(/Этот email уже занят/i)).toBeInTheDocument();
  });

  it("открывает форму смены пароля", async () => {
    render(<ProfilePage />);
    expect(screen.queryByLabelText("Новый пароль")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Изменить пароль/i }));
    expect(screen.getByLabelText("Новый пароль")).toBeInTheDocument();
  });

  it("отклоняет пароль короче 8 байт", async () => {
    render(<ProfilePage />);
    await userEvent.click(screen.getByRole("button", { name: /Изменить пароль/i }));

    const currentPwdInput = document.getElementById("current-password") as HTMLInputElement;
    await userEvent.type(currentPwdInput, "oldpass");
    await userEvent.type(screen.getByLabelText("Новый пароль"), "short");
    await userEvent.type(screen.getByLabelText("Повторите новый пароль"), "short");

    await userEvent.click(screen.getByRole("button", { name: /Сменить пароль/i }));
    expect(await screen.findByText(/от 8 до 72 байт/i)).toBeInTheDocument();
  });

  it("сообщает о несовпадении паролей", async () => {
    render(<ProfilePage />);
    await userEvent.click(screen.getByRole("button", { name: /Изменить пароль/i }));

    const currentPwdInput = document.getElementById("current-password") as HTMLInputElement;
    await userEvent.type(currentPwdInput, "oldpass");
    await userEvent.type(screen.getByLabelText("Новый пароль"), "newpassword");
    await userEvent.type(screen.getByLabelText("Повторите новый пароль"), "different");

    await userEvent.click(screen.getByRole("button", { name: /Сменить пароль/i }));
    expect(await screen.findByText(/Новые пароли не совпадают/i)).toBeInTheDocument();
  });

  it("сохраняет новый пароль", async () => {
    const changePassword = jest.fn().mockReturnValue({ unwrap: () => Promise.resolve({}) });
    mockApi.useChangePasswordMutation.mockReturnValue([changePassword, { isLoading: false }]);

    render(<ProfilePage />);
    await userEvent.click(screen.getByRole("button", { name: /Изменить пароль/i }));

    const currentPwdInput = document.getElementById("current-password") as HTMLInputElement;
    await userEvent.type(currentPwdInput, "oldpass");
    await userEvent.type(screen.getByLabelText("Новый пароль"), "newpassword");
    await userEvent.type(screen.getByLabelText("Повторите новый пароль"), "newpassword");

    await userEvent.click(screen.getByRole("button", { name: /Сменить пароль/i }));

    await waitFor(() => {
      expect(changePassword).toHaveBeenCalledWith({
        current_password: "oldpass",
        new_password: "newpassword",
      });
    });
    expect(await screen.findByText("Пароль обновлён")).toBeInTheDocument();
    expect(screen.queryByLabelText("Новый пароль")).not.toBeInTheDocument();
  });

  it("сообщает о неверном текущем пароле при ответе 400", async () => {
    const changePassword = jest.fn().mockReturnValue({
      unwrap: () => Promise.reject({ status: 400 }),
    });
    mockApi.useChangePasswordMutation.mockReturnValue([changePassword, { isLoading: false }]);

    render(<ProfilePage />);
    await userEvent.click(screen.getByRole("button", { name: /Изменить пароль/i }));

    const currentPwdInput = document.getElementById("current-password") as HTMLInputElement;
    await userEvent.type(currentPwdInput, "wrong");
    await userEvent.type(screen.getByLabelText("Новый пароль"), "newpassword");
    await userEvent.type(screen.getByLabelText("Повторите новый пароль"), "newpassword");

    await userEvent.click(screen.getByRole("button", { name: /Сменить пароль/i }));
    expect(await screen.findByText(/Текущий пароль неверен/i)).toBeInTheDocument();
  });

  it("отклоняет неподдерживаемый тип файла для аватара", async () => {
    render(<ProfilePage />);
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(["data"], "avatar.gif", { type: "image/gif" });
    Object.defineProperty(input, "files", {
      value: [file],
      configurable: true,
    });
    input.dispatchEvent(new Event("change", { bubbles: true }));

    expect(await screen.findByText(/Допустимы только JPEG, PNG или WebP/i)).toBeInTheDocument();
  });

  it("отклоняет файл больше 5 МБ", async () => {
    render(<ProfilePage />);
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const big = new File([new Uint8Array(5 * 1024 * 1024 + 1)], "big.png", {
      type: "image/png",
    });
    Object.defineProperty(input, "files", {
      value: [big],
      configurable: true,
    });
    input.dispatchEvent(new Event("change", { bubbles: true }));

    expect(await screen.findByText(/Файл больше 5 МБ/i)).toBeInTheDocument();
  });
});
