import "@testing-library/jest-dom/jest-globals";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react";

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

describe("Стартовая страница", () => {
  beforeEach(() => {
    mockNavigate.mockClear();
  });

  it("открывает регистрацию по кнопке «Создайте свою первую мечту»", () => {
    render(<Landing />);
    fireEvent.click(screen.getByRole("button", { name: /Создайте свою первую мечту/i }));
    expect(mockNavigate).toHaveBeenCalledWith("/registration");
  });

  it("открывает регистрацию по кнопке «Начните мечтать бесплатно»", () => {
    render(<Landing />);
    fireEvent.click(screen.getByRole("button", { name: /Начните мечтать бесплатно/i }));
    expect(mockNavigate).toHaveBeenCalledWith("/registration");
  });

  it("прокручивает страницу до описания возможностей по кнопке «Смотрите как это работает»", () => {
    render(<Landing />);
    const scrollIntoView = jest.fn();
    const featuresEl = document.getElementById("features");
    expect(featuresEl).toBeInTheDocument();
    featuresEl!.scrollIntoView = scrollIntoView;

    fireEvent.click(screen.getByRole("button", { name: /Смотрите как это работает/i }));
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth" });
  });
});
