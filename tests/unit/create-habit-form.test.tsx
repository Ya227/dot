import "@testing-library/jest-dom/jest-globals";

import React from "react";

import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react";

import { CreateHabitForm } from "../../src/features/createHabitForm/createHabitForm";

describe("Форма создания привычки", () => {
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

  it("убирает пробелы по краям названия и отправляет привычку без привязки к мечте", () => {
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

  it("показывает состояние сохранения и отключает кнопки", () => {
    render(<CreateHabitForm isSaving onSubmit={jest.fn()} onCancel={jest.fn()} />);

    expect(screen.getByRole("button", { name: "Сохранение..." })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Отмена" })).toBeDisabled();
  });

  it("отменяет создание привычки по кнопке «Отмена»", () => {
    const onCancel = jest.fn();
    render(<CreateHabitForm onSubmit={jest.fn()} onCancel={onCancel} />);

    fireEvent.click(screen.getByRole("button", { name: "Отмена" }));

    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("закрывает форму при нажатии на фон и оставляет её открытой при нажатии внутри", () => {
    const onCancel = jest.fn();
    const { container } = render(<CreateHabitForm onSubmit={jest.fn()} onCancel={onCancel} />);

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
