import "@testing-library/jest-dom/jest-globals";

import React from "react";

import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react";

import { WelcomeHabits } from "../../src/components/welcomeHabits/welcomeHabits";

describe("WelcomeHabits", () => {
  it("использует значения по умолчанию", () => {
    render(<WelcomeHabits />);

    expect(screen.getByRole("heading", { name: "Мои привычки" })).toBeInTheDocument();
    expect(
      screen.getByText("Небольшие действия, из которых складываются большие перемены."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "+ Новая привычка" }),
    ).toBeInTheDocument();
  });

  it("отображает переданные заголовок, подзаголовок и текст кнопки", () => {
    render(
      <WelcomeHabits
        title="Ежедневные привычки"
        subtitle="Сделайте первый шаг сегодня"
        buttonText="Добавить привычку"
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Ежедневные привычки" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Сделайте первый шаг сегодня")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Добавить привычку" }),
    ).toBeInTheDocument();
  });

  it("вызывает обработчик кнопки создания привычки", () => {
    const onNewHabitClick = jest.fn();

    render(<WelcomeHabits onNewHabitClick={onNewHabitClick} />);

    fireEvent.click(screen.getByRole("button", { name: "+ Новая привычка" }));

    expect(onNewHabitClick).toHaveBeenCalledTimes(1);
  });

  it("не падает при отсутствии обработчика кнопки", () => {
    render(<WelcomeHabits />);

    expect(() => {
      fireEvent.click(screen.getByRole("button", { name: "+ Новая привычка" }));
    }).not.toThrow();
  });
});
