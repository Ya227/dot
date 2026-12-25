import "@testing-library/jest-dom/jest-globals";

import React from "react";

import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { render, screen } from "@testing-library/react";

import { Resources } from "../../src/features/aboutDream/Resources";

describe("Resources", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("показывает ссылки Wildberries и Ozon под заголовком и чертой", async () => {
    jest.spyOn(console, "warn").mockImplementation(() => {});

    render(<Resources dreamTitle="Новый велосипед" visible />);

    const header = screen.getByRole("heading", {
      name: "Товары для осуществления вашей мечты",
    }).parentElement?.parentElement;
    const wildberriesLink = screen.getByRole("link", { name: "Искать на Wildberries" });
    const ozonLink = screen.getByRole("link", { name: "Искать на Ozon" });
    const resourcesContainer = wildberriesLink.parentElement?.parentElement;

    expect(ozonLink.parentElement).toBe(wildberriesLink.parentElement);
    expect(resourcesContainer?.firstElementChild).toBe(header);
    expect(resourcesContainer?.children[1]).toBe(wildberriesLink.parentElement);

    await screen.findByText(/Не удалось загрузить карточки товаров/);
    expect(resourcesContainer?.firstElementChild).toBe(header);
    expect(resourcesContainer?.children[1]).toBe(wildberriesLink.parentElement);
  });
});
