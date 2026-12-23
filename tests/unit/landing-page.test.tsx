import "@testing-library/jest-dom/jest-globals";
import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";

if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = jest.fn();
}

import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";

import { Landing } from "../../src/pages/landing/LandingPage";
import { mockNavigate } from "../mocks/api";

jest.mock("react-router-dom", () => ({
  useNavigate: () => mockNavigate,
}));

jest.mock("../../src/components/features/features", () => ({
  featuresList: [
    [() => <span>icon1</span>, "Разбивает на шаги", "Описание 1"],
    [() => <span>icon2</span>, "Адаптируется", "Описание 2"],
    [() => <span>icon3</span>, "Поддерживает", "Описание 3"],
  ],
}));

beforeEach(() => {
  mockNavigate.mockClear();
});

afterEach(() => {
  jest.clearAllMocks();
});

describe("LandingPage", () => {
  it("рендерит hero-заголовок и eyebrow", () => {
    render(<Landing />);
    expect(
      screen.getByText(/Превращайте свои мечты в реальность/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Ваши мечты теперь осуществимы/i)
    ).toBeInTheDocument();
  });

  it("рендерит все три карточки фич", () => {
    render(<Landing />);
    expect(screen.getByText("Разбивает на шаги")).toBeInTheDocument();
    expect(screen.getByText("Адаптируется")).toBeInTheDocument();
    expect(screen.getByText("Поддерживает")).toBeInTheDocument();
  });

  it("кнопка 'Создайте свою первую мечту' ведёт на /registration", () => {
    render(<Landing />);
    fireEvent.click(
      screen.getByRole("button", { name: /Создайте свою первую мечту/i })
    );
    expect(mockNavigate).toHaveBeenCalledWith("/registration");
  });

  it("кнопка в CTA ведёт на /registration", () => {
    render(<Landing />);
    fireEvent.click(
      screen.getByRole("button", { name: /Начните мечтать бесплатно/i })
    );
    expect(mockNavigate).toHaveBeenCalledWith("/registration");
  });

  it("кнопка 'Смотрите как это работает' скроллит к #features", () => {
    render(<Landing />);
    const scrollIntoView = jest.fn();
    const featuresEl = document.getElementById("features");
    expect(featuresEl).toBeInTheDocument();
    featuresEl!.scrollIntoView = scrollIntoView;

    fireEvent.click(
      screen.getByRole("button", { name: /Смотрите как это работает/i })
    );
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth" });
  });

  it("рендерит CTA-заголовок", () => {
    render(<Landing />);
    expect(
      screen.getByText(/Ваша мечта не должна ждать/i)
    ).toBeInTheDocument();
  });
});