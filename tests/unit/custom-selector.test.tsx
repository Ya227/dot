import "@testing-library/jest-dom/jest-globals";

import React from "react";

import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react";

import { CustomSelector } from "../../src/components/customSelector/customSelector";

const options = [
  { value: "none", label: "Без мечты" },
  { value: "dream-1", label: "Открыть кофейню" },
  { value: "dream-2", label: "Выучить испанский", disabled: true },
];

describe("CustomSelector", () => {
  it("показывает placeholder при отсутствии выбранной опции", () => {
    render(
      <CustomSelector
        value=""
        options={options}
        onChange={jest.fn()}
        placeholder="Выберите мечту"
      />,
    );

    expect(screen.getByRole("button", { name: "Выберите мечту" })).toHaveTextContent(
      "Выберите мечту",
    );
  });

  it("показывает название выбранной опции", () => {
    render(
      <CustomSelector
        value="dream-1"
        options={options}
        onChange={jest.fn()}
        ariaLabel="Связанная мечта"
      />,
    );

    expect(screen.getByRole("button", { name: "Связанная мечта" })).toHaveTextContent(
      "Открыть кофейню",
    );
  });

  it("открывает список и выбирает опцию", () => {
    const onChange = jest.fn();

    render(
      <CustomSelector
        value="none"
        options={options}
        onChange={onChange}
        ariaLabel="Связанная мечта"
      />,
    );

    const trigger = screen.getByRole("button", { name: "Связанная мечта" });
    fireEvent.click(trigger);

    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("listbox", { name: "Связанная мечта" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Открыть кофейню" })).toHaveAttribute(
      "aria-selected",
      "false",
    );

    fireEvent.click(screen.getByRole("option", { name: "Открыть кофейню" }));

    expect(onChange).toHaveBeenCalledWith("dream-1");
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("отмечает выбранную опцию", () => {
    render(
      <CustomSelector
        value="dream-1"
        options={options}
        onChange={jest.fn()}
        ariaLabel="Связанная мечта"
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Связанная мечта" }));

    expect(screen.getByRole("option", { name: "Открыть кофейню" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("закрывает список клавишей Escape", () => {
    render(
      <CustomSelector
        value="none"
        options={options}
        onChange={jest.fn()}
        ariaLabel="Связанная мечта"
      />,
    );

    const trigger = screen.getByRole("button", { name: "Связанная мечта" });
    fireEvent.click(trigger);
    fireEvent.keyDown(trigger, { key: "Escape" });

    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("закрывает список при клике вне компонента", () => {
    render(
      <div>
        <CustomSelector
          value="none"
          options={options}
          onChange={jest.fn()}
          ariaLabel="Связанная мечта"
        />
        <button type="button">Внешняя кнопка</button>
      </div>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Связанная мечта" }));
    expect(screen.getByRole("listbox")).toBeInTheDocument();

    fireEvent.mouseDown(screen.getByRole("button", { name: "Внешняя кнопка" }));
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("не позволяет выбрать disabled-опцию", () => {
    const onChange = jest.fn();

    render(
      <CustomSelector
        value="none"
        options={options}
        onChange={onChange}
        ariaLabel="Связанная мечта"
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Связанная мечта" }));

    const disabledOption = screen.getByRole("option", { name: "Выучить испанский" });
    expect(disabledOption).toBeDisabled();

    fireEvent.click(disabledOption);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("отключает кнопку при disabled=true", () => {
    render(
      <CustomSelector
        value="dream-1"
        options={options}
        onChange={jest.fn()}
        ariaLabel="Связанная мечта"
        disabled
      />,
    );

    const trigger = screen.getByRole("button", { name: "Связанная мечта" });
    expect(trigger).toBeDisabled();

    fireEvent.click(trigger);
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("переключает раскрытый список повторным кликом", () => {
    render(
      <CustomSelector
        value="none"
        options={options}
        onChange={jest.fn()}
        ariaLabel="Связанная мечта"
      />,
    );

    const trigger = screen.getByRole("button", { name: "Связанная мечта" });
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");

    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });
});
