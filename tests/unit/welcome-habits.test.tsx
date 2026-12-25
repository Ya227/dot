import "@testing-library/jest-dom/jest-globals";

import React from "react";

import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react";

import { WelcomeHabits } from "../../src/components/welcomeHabits/welcomeHabits";

describe("Создание привычки со страницы привычек", () => {
  it("открывает создание привычки по кнопке «+ Новая привычка»", () => {
    const onNewHabitClick = jest.fn();

    render(<WelcomeHabits onNewHabitClick={onNewHabitClick} />);

    fireEvent.click(screen.getByRole("button", { name: "+ Новая привычка" }));

    expect(onNewHabitClick).toHaveBeenCalledTimes(1);
  });
});
