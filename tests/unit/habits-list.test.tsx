import "@testing-library/jest-dom/jest-globals";

import React from "react";

import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react";

import { HabitDeleteDialog, HabitItem, HabitsList } from "../../src/features/habitsList/habitsList";

const habitOne: HabitItem = {
  id: "habit-1",
  title: "Читать",
  completedCount: 2,
  dreamId: "dream-1",
  dreamTitle: "Открыть библиотеку",
  dreamImageUrl: "https://example.com/library.jpg",
  weekDays: [true, false, true, false, false, false, false],
};

const habitTwo: HabitItem = {
  id: "habit-2",
  title: "Бегать",
  completedCount: 0,
  dreamId: null,
  weekDays: [false, false, false, false, false, false, false],
};

describe("Список привычек", () => {
  it("показывает привычку, связанную мечту, её изображение и число выполнений", () => {
    render(<HabitsList habits={[habitOne]} />);

    expect(screen.getByText("Читать")).toBeInTheDocument();
    expect(screen.getByText("Открыть библиотеку")).toBeInTheDocument();
    expect(screen.getByText("Выполнено 2 раза")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Открыть библиотеку" })).toHaveAttribute(
      "src",
      "https://example.com/library.jpg",
    );
  });

  it("показывает заглушку, если у мечты нет изображения", () => {
    render(<HabitsList habits={[habitTwo]} />);

    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.getByText("Бегать")).toBeInTheDocument();
  });

  it.each([
    [1, "Выполнено 1 раз"],
    [2, "Выполнено 2 раза"],
    [5, "Выполнено 5 раз"],
    [21, "Выполнено 21 раз"],
  ])("выбирает правильную форму слова «раз» для числа %i", (completedCount, expected) => {
    render(<HabitsList habits={[{ ...habitTwo, completedCount }]} />);

    expect(screen.getByText(expected)).toBeInTheDocument();
  });
});

describe("Подтверждение удаления привычки", () => {
  it("закрывает окно при нажатии на фон до начала удаления и блокирует закрытие во время удаления", () => {
    const onCancel = jest.fn();
    const { rerender, container } = render(
      <HabitDeleteDialog
        habit={habitOne}
        isDeleting={false}
        onConfirm={jest.fn()}
        onCancel={onCancel}
      />,
    );

    const backdrop = container.firstElementChild;
    fireEvent.mouseDown(backdrop!);
    expect(onCancel).toHaveBeenCalledTimes(1);

    rerender(
      <HabitDeleteDialog habit={habitOne} isDeleting onConfirm={jest.fn()} onCancel={onCancel} />,
    );
    fireEvent.mouseDown(container.firstElementChild!);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
