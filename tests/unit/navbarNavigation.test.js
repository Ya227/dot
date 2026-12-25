/** @jest-environment jsdom */

const { beforeEach, describe, expect, it } = require("@jest/globals");
const { render, screen, fireEvent, waitFor } = require("@testing-library/react");
const { createElement } = require("react");
const { MemoryRouter, useLocation } = require("react-router-dom");

jest.mock("../../src/services/authApi", () => ({
  getAccessToken: jest.fn(),
  useGetMeQuery: jest.fn(),
}));

const { Navbar } = require("../../src/features/navbar");
const { getAccessToken, useGetMeQuery } = require("../../src/services/authApi");

const refetch = jest.fn();

function CurrentPath() {
  const { pathname } = useLocation();
  return createElement("div", { "data-testid": "location" }, pathname);
}

function renderNavbar(pathname) {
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
    screen.getByText((_, element) => element.textContent === "d.t", { selector: "a" }),
  );

describe("Навигация пользователя", () => {
  beforeEach(() => {
    jest.resetAllMocks();
    getAccessToken.mockReturnValue(null);
    useGetMeQuery.mockReturnValue({ refetch });
  });

  it("показывает первую букву имени без фото и открывает профиль", () => {
    getAccessToken.mockReturnValue("test-token");
    useGetMeQuery.mockReturnValue({ data: { first_name: " яна " }, refetch });
    renderNavbar("/dashboard");
    const profile = screen.getByRole("link", { name: "Профиль" });
    expect(profile.textContent).toBe("Я");
    fireEvent.click(profile);
    expect(screen.getByTestId("location").textContent).toBe("/profile");
  });

  it("показывает фото и заменяет его буквой имени при ошибке загрузки", () => {
    getAccessToken.mockReturnValue("test-token");
    useGetMeQuery.mockReturnValue({
      data: { first_name: "Яна", avatar_url: "/yana.jpg" },
      refetch,
    });
    renderNavbar("/dashboard");
    const profile = screen.getByRole("link", { name: "Профиль" });
    const photo = profile.querySelector("img");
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

  it("проверяет авторизацию и открывает дашборд после нажатия на логотип", async () => {
    getAccessToken.mockReturnValue("test-token");
    refetch.mockResolvedValue({ data: { id: "user" } });
    renderNavbar("/habits");
    clickLogo();
    await waitFor(() => expect(screen.getByTestId("location").textContent).toBe("/dashboard"));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("отправляет пользователя на главную, если токен просрочен", async () => {
    getAccessToken.mockReturnValue("expired-token");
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
