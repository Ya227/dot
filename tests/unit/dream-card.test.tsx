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

describe("DreamCard", () => {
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
    ["not_started", "Не начат"],
    ["active", "Активен"],
    ["completed", "Завершен"],
  ] as const)("отображает статус %s как «%s»", (status, label) => {
    renderDreamCard({ status });

    expect(screen.getByText(label)).toBeInTheDocument();
  });

  it("переходит на страницу мечты при клике по карточке", () => {
    renderDreamCard();

    fireEvent.click(screen.getByText("Открыть кофейню"));

    expect(screen.getByTestId("current-path")).toHaveTextContent("/aboutDream/dream-123");
  });

  it("вызывает onEdit без перехода по клику на кнопку редактирования", () => {
    const onEdit = jest.fn();
    renderDreamCard({ onEdit });

    fireEvent.click(screen.getByRole("button", { name: "Редактировать" }));

    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("current-path")).toHaveTextContent("/");
  });

  it("вызывает onContinueChat без перехода по клику на кнопку чата", () => {
    const onContinueChat = jest.fn();
    renderDreamCard({ onContinueChat });

    fireEvent.click(screen.getByRole("button", { name: "Продолжить чат" }));

    expect(onContinueChat).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("current-path")).toHaveTextContent("/");
  });

  it("вызывает onDelete без перехода по клику на кнопку удаления", () => {
    const onDelete = jest.fn();
    renderDreamCard({ onDelete });

    fireEvent.click(screen.getByRole("button", { name: "Удалить мечту «Открыть кофейню»" }));

    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("current-path")).toHaveTextContent("/");
  });

  it("отключает кнопку удаления и показывает состояние удаления", () => {
    renderDreamCard({ isDeleting: true });

    expect(screen.getByRole("button", { name: "Удалить мечту «Открыть кофейню»" })).toBeDisabled();
  });

  it("без callback кнопки действий не вызывают ошибку или навигацию", () => {
    renderDreamCard();

    expect(() => {
      fireEvent.click(screen.getByRole("button", { name: "Редактировать" }));
      fireEvent.click(screen.getByRole("button", { name: "Продолжить чат" }));
      fireEvent.click(screen.getByRole("button", { name: "Удалить мечту «Открыть кофейню»" }));
    }).not.toThrow();
    expect(screen.getByTestId("current-path")).toHaveTextContent("/");
  });
});
