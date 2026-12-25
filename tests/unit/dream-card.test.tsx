import "@testing-library/jest-dom/jest-globals";

import React from "react";

import { describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";

import { DreamCard, DreamCardProps } from "../../src/features/dreamCard/dreamCard";

const defaultProps: DreamCardProps = {
  dreamId: "dream-123",
  imageSrc: "/dream.jpg",
  title: "Открыть кофейню",
  progress: 64,
  targetDate: "22 декабря 2026 г.",
  status: "active",
};

const CurrentPath = () => {
  const location = useLocation();
  return <span data-testid="current-path">{location.pathname}</span>;
};

const renderDreamCard = (props: Partial<DreamCardProps> = {}) =>
  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <CurrentPath />
      <DreamCard {...defaultProps} {...props} />
    </MemoryRouter>,
  );

describe("Карточка мечты", () => {
  it("отображает изображение, название, прогресс и целевую дату", () => {
    renderDreamCard();

    expect(screen.getByRole("img", { name: "Открыть кофейню" })).toHaveAttribute(
      "src",
      "/dream.jpg",
    );
    expect(screen.getByText("Открыть кофейню")).toBeInTheDocument();
    expect(screen.getByText("64%")).toBeInTheDocument();
    expect(screen.getByText("22 декабря 2026 г.")).toBeInTheDocument();
  });

  it.each([
    ["Не начат", "not_started"],
    ["Активен", "active"],
    ["Завершен", "completed"],
  ] as const)("показывает статус «%s»", (label, status) => {
    renderDreamCard({ status });

    expect(screen.getByText(label)).toBeInTheDocument();
  });

  it("открывает страницу мечты при нажатии на карточку", () => {
    renderDreamCard();

    fireEvent.click(screen.getByText("Открыть кофейню"));

    expect(screen.getByTestId("current-path")).toHaveTextContent("/aboutDream/dream-123");
  });

  it("запускает редактирование без перехода на страницу мечты", () => {
    const onEdit = jest.fn();
    renderDreamCard({ onEdit });

    fireEvent.click(screen.getByRole("button", { name: "Редактировать" }));

    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("current-path")).toHaveTextContent("/");
  });

  it("продолжает чат без перехода на страницу мечты", () => {
    const onContinueChat = jest.fn();
    renderDreamCard({ onContinueChat });

    fireEvent.click(screen.getByRole("button", { name: "Продолжить чат" }));

    expect(onContinueChat).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("current-path")).toHaveTextContent("/");
  });

  it("запрашивает удаление без перехода на страницу мечты", () => {
    const onDelete = jest.fn();
    renderDreamCard({ onDelete });

    fireEvent.click(screen.getByRole("button", { name: "Удалить мечту «Открыть кофейню»" }));

    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("current-path")).toHaveTextContent("/");
  });

  it("блокирует кнопку удаления до завершения операции", () => {
    renderDreamCard({ isDeleting: true });

    expect(screen.getByRole("button", { name: "Удалить мечту «Открыть кофейню»" })).toBeDisabled();
  });
});
