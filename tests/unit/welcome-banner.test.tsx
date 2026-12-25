import "@testing-library/jest-dom/jest-globals";

import React from "react";

import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react";

import { WelcomeBanner } from "../../src/components/welcomeBanner/welcomeBanner";

describe("Приветствие на странице мечт", () => {
  it.each([
    [0, "нет активных мечт"],
    [1, "1 активная мечта"],
    [2, "2 активные мечты"],
    [5, "5 активных мечт"],
    [11, "11 активных мечт"],
  ])(
    "показывает количество активных мечт с правильным окончанием для числа %i",
    (count, phrase) => {
      render(<WelcomeBanner activeDreamsCount={count} />);

      expect(screen.getByText(phrase, { exact: false })).toBeInTheDocument();
    },
  );

  it("открывает создание мечты по кнопке «+ Новая мечта»", () => {
    const onNewDreamClick = jest.fn();

    render(
      <WelcomeBanner username="Анна" activeDreamsCount={1} onNewDreamClick={onNewDreamClick} />,
    );

    expect(screen.getByRole("heading", { name: "Здравствуйте, Анна" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "+ Новая мечта" }));

    expect(onNewDreamClick).toHaveBeenCalledTimes(1);
  });
});
