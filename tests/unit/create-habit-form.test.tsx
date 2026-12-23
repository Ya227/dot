import "@testing-library/jest-dom/jest-globals";

import React from "react";

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react";

import CustomSelector from "../../src/components/customSelector/customSelector";
import { CreateHabitForm } from "../../src/features/createHabitForm/createHabitForm";

jest.mock("../../src/components/customSelector/customSelector", () => ({
  __esModule: true,
  default: jest.fn(),
}));

const mockedCustomSelector = jest.mocked(CustomSelector);

describe("CreateHabitForm", () => {
  beforeEach(() => {
    jest.clearAllMocks();

    mockedCustomSelector.mockImplementation(({ ariaLabel, value, options, onChange }) => (
      <select
        aria-label={ariaLabel}
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </option>
        ))}
      </select>
    ));
  });

  it("отображает пустую форму с заголовком и полями", () => {
    render(<CreateHabitForm onSubmit={jest.fn()} onCancel={jest.fn()} />);

    expect(screen.getByRole("dialog", { name: "Создать новую привычку" })).toBeInTheDocument();
    expect(screen.getByLabelText("Название привычки")).toHaveValue("");
    expect(screen.getByLabelText("Связанная мечта")).toHaveValue("");
    expect(screen.getByRole("button", { name: "Создать привычку" })).toBeInTheDocument();
  });

  it("показывает сообщение об ошибке при пустом названии", () => {
    render(<CreateHabitForm onSubmit={jest.fn()} onCancel={jest.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Создать привычку" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Введите название привычки");
  });

  it("не позволяет отправить название из одних пробелов", () => {
    const onSubmit = jest.fn();
    render(<CreateHabitForm onSubmit={onSubmit} onCancel={jest.fn()} />);

    fireEvent.change(screen.getByLabelText("Название привычки"), {
      target: { value: "   " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Создать привычку" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Введите название привычки");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("очищает ошибку после изменения названия", () => {
    render(<CreateHabitForm onSubmit={jest.fn()} onCancel={jest.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Создать привычку" }));
    expect(screen.getByRole("alert")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Название привычки"), {
      target: { value: "Читать" },
    });

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("отправляет trimmed-название и null для мечты", () => {
    const onSubmit = jest.fn();
    render(<CreateHabitForm onSubmit={onSubmit} onCancel={jest.fn()} />);

    fireEvent.change(screen.getByLabelText("Название привычки"), {
      target: { value: "  Читать 20 минут  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Создать привычку" }));

    expect(onSubmit).toHaveBeenCalledWith({
      title: "Читать 20 минут",
      dreamId: null,
    });
  });

  it("отправляет выбранную мечту", () => {
    const onSubmit = jest.fn();
    render(
      <CreateHabitForm
        dreams={[
          { id: "dream-1", title: "Открыть кофейню" },
          { id: "dream-2", title: "Выучить испанский" },
        ]}
        onSubmit={onSubmit}
        onCancel={jest.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText("Название привычки"), {
      target: { value: "Учить слова" },
    });
    fireEvent.change(screen.getByLabelText("Связанная мечта"), {
      target: { value: "dream-2" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Создать привычку" }));

    expect(onSubmit).toHaveBeenCalledWith({
      title: "Учить слова",
      dreamId: "dream-2",
    });
  });

  it("передает полный список опций в CustomSelector", () => {
    render(
      <CreateHabitForm
        dreams={[{ id: "dream-1", title: "Открыть кофейню" }]}
        onSubmit={jest.fn()}
        onCancel={jest.fn()}
      />,
    );

    expect(mockedCustomSelector).toHaveBeenCalled();
    expect(mockedCustomSelector.mock.calls[0][0].options).toEqual([
      { value: "", label: "Без мечты" },
      { value: "dream-1", label: "Открыть кофейню" },
    ]);
  });

  it("показывает состояние сохранения и отключает кнопки", () => {
    render(
      <CreateHabitForm
        isSaving
        onSubmit={jest.fn()}
        onCancel={jest.fn()}
      />,
    );

    expect(screen.getByRole("button", { name: "Сохранение..." })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Отмена" })).toBeDisabled();
  });

  it("не отправляет форму повторно во время сохранения", () => {
    const onSubmit = jest.fn();
    render(
      <CreateHabitForm
        isSaving
        onSubmit={onSubmit}
        onCancel={jest.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText("Название привычки"), {
      target: { value: "Читать" },
    });
    fireEvent.submit(screen.getByRole("button", { name: "Сохранение..." }).closest("form")!);

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("вызывает onCancel кнопкой Отмена", () => {
    const onCancel = jest.fn();
    render(<CreateHabitForm onSubmit={jest.fn()} onCancel={onCancel} />);

    fireEvent.click(screen.getByRole("button", { name: "Отмена" }));

    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("закрывает форму кликом по фону и не закрывает кликом внутри", () => {
    const onCancel = jest.fn();
    const { container } = render(
      <CreateHabitForm onSubmit={jest.fn()} onCancel={onCancel} />,
    );

    const dialog = screen.getByRole("dialog", { name: "Создать новую привычку" });
    const backdrop = container.firstElementChild;
    expect(backdrop).not.toBeNull();

    fireEvent.mouseDown(dialog);
    expect(onCancel).not.toHaveBeenCalled();

    fireEvent.mouseDown(backdrop!);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("не закрывает форму по фону во время сохранения", () => {
    const onCancel = jest.fn();
    const { container } = render(
      <CreateHabitForm isSaving onSubmit={jest.fn()} onCancel={onCancel} />,
    );

    fireEvent.mouseDown(container.firstElementChild!);

    expect(onCancel).not.toHaveBeenCalled();
  });
});
