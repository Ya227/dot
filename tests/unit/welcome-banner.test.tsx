import "@testing-library/jest-dom/jest-globals";

import React from "react";

import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react";

import { WelcomeBanner } from "../../src/components/welcomeBanner/welcomeBanner";

describe("WelcomeBanner", () => {
  it("использует значения по умолчанию", () => {
    render(<WelcomeBanner />);

    expect(screen.getByRole("heading", { name: "Здравствуйте, пользователь" })).toBeInTheDocument();
    expect(
      screen.getByText(
        (_, element) =>
          element?.tagName === "P" && element.textContent === "У вас пока нет активных мечт.",
      ),
    ).toBeInTheDocument();
  });

  it("отображает переданные имя и дату", () => {
    render(<WelcomeBanner username="Анна" date="понедельник, 22 декабря" />);

    expect(screen.getByRole("heading", { name: "Здравствуйте, Анна" })).toBeInTheDocument();
    expect(screen.getByText("понедельник, 22 декабря")).toBeInTheDocument();
  });

  it.each([
    [0, "нет активных мечт"],
    [1, "1 активная мечта"],
    [2, "2 активные мечты"],
    [4, "4 активные мечты"],
    [5, "5 активных мечт"],
    [11, "11 активных мечт"],
    [21, "21 активная мечта"],
    [22, "22 активные мечты"],
  ])("правильно форматирует количество мечт: %i", (count, phrase) => {
    render(<WelcomeBanner activeDreamsCount={count} />);

    expect(screen.getByText(phrase, { exact: false })).toBeInTheDocument();
  });

  it("обрабатывает отрицательное количество как ноль", () => {
    render(<WelcomeBanner activeDreamsCount={-3} />);

    expect(screen.getByText("нет активных мечт")).toBeInTheDocument();
  });

  it("округляет дробное положительное количество вниз", () => {
    render(<WelcomeBanner activeDreamsCount={2.9} />);

    expect(screen.getByText("2 активные мечты", { exact: false })).toBeInTheDocument();
  });

  it("вызывает обработчик кнопки новой мечты", () => {
    const onNewDreamClick = jest.fn();

    render(<WelcomeBanner onNewDreamClick={onNewDreamClick} />);

    fireEvent.click(screen.getByRole("button", { name: "+ Новая мечта" }));

    expect(onNewDreamClick).toHaveBeenCalledTimes(1);
  });

  it("не падает при отсутствии обработчика кнопки", () => {
    render(<WelcomeBanner />);

    expect(() => {
      fireEvent.click(screen.getByRole("button", { name: "+ Новая мечта" }));
    }).not.toThrow();
  });
});
