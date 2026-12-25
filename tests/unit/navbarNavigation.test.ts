/** @jest-environment jsdom */

import { createElement } from "react";

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";

jest.mock("../../src/services/authApi", () => ({
  getAccessToken: jest.fn(),
  useGetMeQuery: jest.fn(),
}));

import { Navbar } from "../../src/features/navbar";
import { getAccessToken, useGetMeQuery } from "../../src/services/authApi";

const mockGetAccessToken = jest.mocked(getAccessToken);
const mockUseGetMeQuery = jest.mocked(useGetMeQuery);
const refetch = jest.fn<() => Promise<{ data?: { id: string }; error?: { status: number } }>>();

function CurrentPath() {
  const { pathname } = useLocation();
  return createElement("div", { "data-testid": "location" }, pathname);
}

function renderNavbar(pathname: string) {
  render(
    createElement(
      MemoryRouter,
      {
        initialEntries: [pathname],
        future: { v7_startTransition: true, v7_relativeSplatPath: true },
      },
      createElement(Navbar),
      createElement(CurrentPath),
    ),
  );
}

const clickLogo = () =>
  fireEvent.click(
    screen.getByText((_, element) => element?.textContent === "d.t", { selector: "a" }),
  );

describe("Навигация по сайту", () => {
  beforeEach(() => {
    jest.resetAllMocks();
    mockGetAccessToken.mockReturnValue(null);
    mockUseGetMeQuery.mockReturnValue({ refetch } as unknown as ReturnType<typeof useGetMeQuery>);
  });

  it("показывает первую букву имени без фото и открывает профиль", () => {
    mockGetAccessToken.mockReturnValue("test-token");
    mockUseGetMeQuery.mockReturnValue({
      data: { first_name: " яна " },
      refetch,
    } as unknown as ReturnType<typeof useGetMeQuery>);
    renderNavbar("/dashboard");
    const profile = screen.getByRole("link", { name: "Профиль" });
    expect(profile.textContent).toBe("Я");
    fireEvent.click(profile);
    expect(screen.getByTestId("location").textContent).toBe("/profile");
  });

  it("показывает фото и заменяет его буквой имени при ошибке загрузки", () => {
    mockGetAccessToken.mockReturnValue("test-token");
    mockUseGetMeQuery.mockReturnValue({
      data: { first_name: "Яна", avatar_url: "/yana.jpg" },
      refetch,
    } as unknown as ReturnType<typeof useGetMeQuery>);
    renderNavbar("/dashboard");
    const profile = screen.getByRole("link", { name: "Профиль" });
    const photo = profile.querySelector("img");
    if (!photo) {
      throw new Error("Фото профиля не найдено");
    }
    expect(photo.getAttribute("src")).toBe("/yana.jpg");
    fireEvent.error(photo);
    expect(profile.textContent).toBe("Я");
  });

  it("возвращает гостя на главную при нажатии на логотип", () => {
    renderNavbar("/profile");
    clickLogo();
    expect(screen.getByTestId("location").textContent).toBe("/");
    expect(refetch).not.toHaveBeenCalled();
  });

  it("открывает список мечт при нажатии на логотип после проверки авторизации", async () => {
    mockGetAccessToken.mockReturnValue("test-token");
    refetch.mockResolvedValue({ data: { id: "user" } });
    renderNavbar("/habits");
    clickLogo();
    await waitFor(() => expect(screen.getByTestId("location").textContent).toBe("/dashboard"));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("отправляет пользователя на главную, если токен просрочен", async () => {
    mockGetAccessToken.mockReturnValue("expired-token");
    refetch.mockResolvedValue({ error: { status: 401 } });
    renderNavbar("/profile");
    clickLogo();
    await waitFor(() => expect(screen.getByTestId("location").textContent).toBe("/"));
  });

  it.each([
    ["Войти", "/login"],
    ["Начать бесплатно", "/registration"],
  ])("открывает нужную страницу по кнопке «%s»", (label, pathname) => {
    renderNavbar("/");
    fireEvent.click(screen.getByRole("button", { name: label }));
    expect(screen.getByTestId("location").textContent).toBe(pathname);
  });
});
