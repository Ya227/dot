import "@testing-library/jest-dom/jest-globals";

import React from "react";

import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { render, screen } from "@testing-library/react";

import { Resources } from "../../src/features/aboutDream/Resources";

jest.mock("../../src/features/aboutDream/resources/catalogs", () => ({
  ...jest.requireActual<typeof import("../../src/features/aboutDream/resources/catalogs")>(
    "../../src/features/aboutDream/resources/catalogs",
  ),
  searchWildberries: async () => {
    throw new Error("HTTP 503");
  },
  searchFakeStore: async () => [],
  searchMakeup: async () => [],
}));

describe("Поиск товаров для мечты", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("оставляет ссылки на поиск товаров по мечте при сбое каталога", async () => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
    jest.spyOn(console, "error").mockImplementation(() => {});
    render(<Resources dreamTitle="Хочу купить новый велосипед" visible />);

    await screen.findByText(/Не удалось загрузить карточки товаров/);
    const query = encodeURIComponent("новый велосипед");
    expect(screen.getByRole("link", { name: "Искать на Wildberries" })).toHaveAttribute(
      "href",
      `https://www.wildberries.ru/catalog/0/search.aspx?search=${query}`,
    );
    expect(screen.getByRole("link", { name: "Искать на Ozon" })).toHaveAttribute(
      "href",
      `https://www.ozon.ru/search/?text=${query}`,
    );
  });
});
