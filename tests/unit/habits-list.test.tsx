import "@testing-library/jest-dom/jest-globals";

import React from "react";

import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen, within } from "@testing-library/react";

import {
  HabitDeleteDialog,
  HabitItem,
  HabitsList,
} from "../../src/features/habitsList/habitsList";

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

describe("HabitsList", () => {
  it("отображает заголовки и пустой список", () => {
    render(<HabitsList habits={[]} />);

    expect(screen.getByLabelText("Список привычек")).toBeInTheDocument();
    expect(screen.getByText("Привычки")).toBeInTheDocument();
    for (const label of ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"]) {
      expect(screen.getAllByText(label).length).toBeGreaterThan(0);
    }
  });

  it("отображает название привычки, мечту, изображение и счетчик", () => {
    render(<HabitsList habits={[habitOne]} />);

    expect(screen.getByText("Читать")).toBeInTheDocument();
    expect(screen.getByText("Открыть библиотеку")).toBeInTheDocument();
    expect(screen.getByText("Выполнено 2 раза")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Открыть библиотеку" })).toHaveAttribute(
      "src",
      "https://example.com/library.jpg",
    );
  });

  it("показывает placeholder при отсутствии изображения мечты", () => {
    render(<HabitsList habits={[habitTwo]} />);

    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.getByText("Бегать")).toBeInTheDocument();
  });

  it("отмечает выполненные и невыполненные дни", () => {
    render(<HabitsList habits={[habitOne]} />);

    expect(screen.getByRole("button", { name: "Читать, Пн: выполнено" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Читать, Вт: не выполнено" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("вызывает onToggleDay с обратным состоянием дня", () => {
    const onToggleDay = jest.fn();
    render(<HabitsList habits={[habitOne]} onToggleDay={onToggleDay} />);

    fireEvent.click(screen.getByRole("button", { name: "Читать, Вт: не выполнено" }));

    expect(onToggleDay).toHaveBeenCalledWith("habit-1", 1, true);

    fireEvent.click(screen.getByRole("button", { name: "Читать, Пн: выполнено" }));
    expect(onToggleDay).toHaveBeenCalledWith("habit-1", 0, false);
  });

  it("локально переключает день при отсутствии onToggleDay", () => {
    render(<HabitsList habits={[habitTwo]} />);

    fireEvent.click(screen.getByRole("button", { name: "Бегать, Пн: не выполнено" }));

    expect(screen.getByRole("button", { name: "Бегать, Пн: выполнено" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByText("Выполнено 1 раз")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Бегать, Пн: выполнено" }));
    expect(screen.getByText("Выполнено 0 раз")).toBeInTheDocument();
  });

  it.each([
    [1, "Выполнено 1 раз"],
    [2, "Выполнено 2 раза"],
    [5, "Выполнено 5 раз"],
    [21, "Выполнено 21 раз"],
  ])("правильно форматирует счетчик %i", (completedCount, expected) => {
    render(<HabitsList habits={[{ ...habitTwo, completedCount }]} />);

    expect(screen.getByText(expected)).toBeInTheDocument();
  });

  it("обрабатывает отрицательный счетчик как ноль", () => {
    render(<HabitsList habits={[{ ...habitTwo, completedCount: -3 }]} />);

    expect(screen.getByText("Выполнено 0 раз")).toBeInTheDocument();
  });

  it("вызывает onDeleteHabit с выбранной привычкой", () => {
    const onDeleteHabit = jest.fn();
    render(
      <HabitsList
        habits={[habitOne]}
        onDeleteHabit={onDeleteHabit}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Удалить привычку «Читать»" }));

    expect(onDeleteHabit).toHaveBeenCalledWith(habitOne);
  });

  it("отключает кнопку удаления и показывает состояние удаления", () => {
    render(
      <HabitsList
        habits={[habitOne]}
        onDeleteHabit={jest.fn()}
        deletingHabitId="habit-1"
      />,
    );

    expect(
      screen.getByRole("button", { name: "Удалить привычку «Читать»" }),
    ).toBeDisabled();
  });

  it("отключает только pending-день и сохраняет остальные дни доступными", () => {
    render(
      <HabitsList
        habits={[habitOne]}
        onToggleDay={jest.fn()}
        pendingDayKey="habit-1:1"
      />,
    );

    expect(screen.getByRole("button", { name: "Читать, Вт: не выполнено" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Читать, Пн: выполнено" })).toBeEnabled();
  });
});

describe("HabitDeleteDialog", () => {
  it("ничего не показывает без выбранной привычки", () => {
    render(
      <HabitDeleteDialog
        habit={null}
        isDeleting={false}
        onConfirm={jest.fn()}
        onCancel={jest.fn()}
      />,
    );

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("показывает название привычки и вызывает onCancel", () => {
    const onCancel = jest.fn();
    render(
      <HabitDeleteDialog
        habit={habitOne}
        isDeleting={false}
        onConfirm={jest.fn()}
        onCancel={onCancel}
      />,
    );

    const dialog = screen.getByRole("alertdialog");
    expect(within(dialog).getByText("Хотите удалить привычку «Читать»?")).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("button", { name: "Нет" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("вызывает onConfirm кнопкой Да", () => {
    const onConfirm = jest.fn();
    render(
      <HabitDeleteDialog
        habit={habitOne}
        isDeleting={false}
        onConfirm={onConfirm}
        onCancel={jest.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Да" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("показывает состояние удаления и отключает обе кнопки", () => {
    render(
      <HabitDeleteDialog
        habit={habitOne}
        isDeleting
        onConfirm={jest.fn()}
        onCancel={jest.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: "Удаление..." })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Нет" })).toBeDisabled();
  });

  it("закрывает диалог кликом по фону только вне состояния удаления", () => {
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
      <HabitDeleteDialog
        habit={habitOne}
        isDeleting
        onConfirm={jest.fn()}
        onCancel={onCancel}
      />,
    );
    fireEvent.mouseDown(container.firstElementChild!);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
