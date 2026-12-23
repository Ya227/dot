import "@testing-library/jest-dom/jest-globals";

import React from "react";

import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen, within } from "@testing-library/react";

import { CustomCalendar } from "../../src/components/customCalendar/customCalendar";

describe("CustomCalendar", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date("2026-12-22T12:00:00"));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("показывает placeholder при пустом значении", () => {
    render(<CustomCalendar value="" onChange={jest.fn()} ariaLabel="Срок мечты" />);

    expect(screen.getByRole("button", { name: "Срок мечты" })).toHaveTextContent(
      "Выберите дату",
    );
  });

  it("форматирует переданную дату на русском языке", () => {
    render(
      <CustomCalendar
        value="2027-01-15"
        onChange={jest.fn()}
        ariaLabel="Срок мечты"
      />,
    );

    expect(screen.getByRole("button", { name: "Срок мечты" })).toHaveTextContent(
      "15 января 2027 г.",
    );
  });

  it("показывает пустое значение для некорректной даты", () => {
    render(
      <CustomCalendar
        value="2027-02-31"
        onChange={jest.fn()}
        placeholder="Не выбрана"
        ariaLabel="Срок мечты"
      />,
    );

    expect(screen.getByRole("button", { name: "Срок мечты" })).toHaveTextContent(
      "Не выбрана",
    );
  });

  it("создает hidden input с name и value", () => {
    render(
      <CustomCalendar
        name="deadline"
        value="2027-01-15"
        onChange={jest.fn()}
        ariaLabel="Срок мечты"
      />,
    );

    const hiddenInput = document.querySelector<HTMLInputElement>('input[type="hidden"]');
    expect(hiddenInput).toHaveAttribute("name", "deadline");
    expect(hiddenInput).toHaveValue("2027-01-15");
  });

  it("открывает календарь и выбирает дату", () => {
    const onChange = jest.fn();
    render(
      <CustomCalendar
        value="2026-12-22"
        onChange={onChange}
        ariaLabel="Срок мечты"
      />,
    );

    const trigger = screen.getByRole("button", { name: "Срок мечты" });
    fireEvent.click(trigger);

    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const dialog = screen.getByRole("dialog", { name: "Срок мечты" });
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getByText("декабрь 2026 г.")).toBeInTheDocument();

    const day = within(dialog).getByRole("button", { name: "24 декабря 2026 г." });
    expect(day).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(day);

    expect(onChange).toHaveBeenCalledWith("2026-12-24");
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("отмечает выбранную дату", () => {
    render(
      <CustomCalendar
        value="2026-12-22"
        onChange={jest.fn()}
        ariaLabel="Срок мечты"
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Срок мечты" }));

    expect(
      screen.getByRole("button", { name: "22 декабря 2026 г." }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("переключает месяцы кнопками навигации", () => {
    render(
      <CustomCalendar
        value="2026-12-22"
        onChange={jest.fn()}
        ariaLabel="Срок мечты"
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Срок мечты" }));
    expect(screen.getByText("декабрь 2026 г.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Следующий месяц" }));
    expect(screen.getByText("январь 2027 г.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Предыдущий месяц" }));
    expect(screen.getByText("декабрь 2026 г.")).toBeInTheDocument();
  });

  it("отключает даты раньше min и позже max", () => {
    render(
      <CustomCalendar
        value="2026-12-22"
        min="2026-12-20"
        max="2026-12-24"
        onChange={jest.fn()}
        ariaLabel="Срок мечты"
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Срок мечты" }));
    const dialog = screen.getByRole("dialog", { name: "Срок мечты" });

    expect(within(dialog).getByRole("button", { name: "19 декабря 2026 г." })).toBeDisabled();
    expect(within(dialog).getByRole("button", { name: "20 декабря 2026 г." })).toBeEnabled();
    expect(within(dialog).getByRole("button", { name: "24 декабря 2026 г." })).toBeEnabled();
    expect(within(dialog).getByRole("button", { name: "25 декабря 2026 г." })).toBeDisabled();
  });

  it("закрывает календарь клавишей Escape", () => {
    render(
      <CustomCalendar
        value=""
        onChange={jest.fn()}
        ariaLabel="Срок мечты"
      />,
    );

    const trigger = screen.getByRole("button", { name: "Срок мечты" });
    fireEvent.click(trigger);
    fireEvent.keyDown(trigger, { key: "Escape" });

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("закрывает календарь при клике вне компонента", () => {
    render(
      <div>
        <CustomCalendar
          value=""
          onChange={jest.fn()}
          ariaLabel="Срок мечты"
        />
        <button type="button">Внешняя кнопка</button>
      </div>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Срок мечты" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    fireEvent.mouseDown(screen.getByRole("button", { name: "Внешняя кнопка" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("отключает кнопку при disabled=true", () => {
    render(
      <CustomCalendar
        value=""
        onChange={jest.fn()}
        ariaLabel="Срок мечты"
        disabled
      />,
    );

    const trigger = screen.getByRole("button", { name: "Срок мечты" });
    expect(trigger).toBeDisabled();

    fireEvent.click(trigger);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("переключает раскрытый календарь повторным кликом", () => {
    render(
      <CustomCalendar
        value=""
        onChange={jest.fn()}
        ariaLabel="Срок мечты"
      />,
    );

    const trigger = screen.getByRole("button", { name: "Срок мечты" });
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");

    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
