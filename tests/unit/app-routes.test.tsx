import React from "react";

import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react";

import App from "../../src/app";

jest.mock("../../src/brojs", () => ({ appPath: "/dot", features: { habits: true } }));
jest.mock("../../src/features/navbar", () => () => <nav>Навигация</nav>);
jest.mock("../../src/pages/landing/LandingPage", () => () => "Главная");
jest.mock("../../src/pages/dashboard", () => () => "Дашборд");
jest.mock("../../src/pages/profile/ProfilePage", () => () => "Профиль");
jest.mock("../../src/pages/aboutDream/aboutDream", () => () => "Мечта");
jest.mock("../../src/pages/dreamform", () => () => "Новая мечта");
jest.mock("../../src/pages/habits", () => () => "Привычки");
jest.mock("../../src/pages/login/LoginPage", () => () => "Вход");
jest.mock("../../src/pages/registration/RegisterPage", () => () => "Регистрация");

describe("Маршруты приложения", () => {
  afterEach(() => {
    window.history.replaceState(null, "", "/");
    window.localStorage.removeItem("dot.accessToken");
  });

  it.each(["/dot/s", "/dot/profile/extra", "/dot/unknown/path?tab=1"])(
    "показывает ошибку 404 для адреса %s и позволяет вернуться на главную",
    (url) => {
      window.history.replaceState(null, "", url);
      render(<App />);
      expect(screen.getByRole("heading", { name: "404 — Страница не найдена" })).toBeTruthy();
      expect(screen.queryByText("Навигация")).toBeNull();
      fireEvent.click(screen.getByRole("link", { name: "На главную" }));
      expect(screen.getByText("Главная")).toBeTruthy();
    },
  );

  it.each([
    ["Профиль", "/dot/profile"],
    ["Вход", "/dot/login"],
    ["Мечта", "/dot/aboutDream/1?tab=plan"],
  ])("открывает страницу «%s» по прямой ссылке", (title, url) => {
    if (url !== "/dot/login") {
      window.localStorage.setItem("dot.accessToken", "test-access-token");
    }
    window.history.replaceState(null, "", url);
    render(<App />);
    expect(screen.getByText(title)).toBeTruthy();
  });

  it("перенаправляет гостя с защищённого маршрута на страницу входа", () => {
    window.history.replaceState(null, "", "/dot/profile");
    render(<App />);
    expect(screen.getByText("Вход")).toBeTruthy();
  });
});
