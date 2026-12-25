import "@testing-library/jest-dom/jest-globals";

import React from "react";

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";

import { WelcomeBanner } from "../../src/components/welcomeBanner/welcomeBanner";
import { CreateDreamForm, DreamFormData } from "../../src/features/createDreamForm/createDreamForm";
import { DreamCard, DreamCardProps } from "../../src/features/dreamCard/dreamCard";
import Dashboard from "../../src/pages/dashboard";
import { useGetMeQuery } from "../../src/services/authApi";
import { Dream, useDeleteDreamMutation, useGetDreamsQuery } from "../../src/services/dreamsApi";

jest.mock("../../public/default.jpg", () => "default-dream.jpg");

jest.mock("../../src/components/welcomeBanner/welcomeBanner", () => ({
  WelcomeBanner: jest.fn(),
}));

jest.mock("../../src/features/createDreamForm/createDreamForm", () => ({
  CreateDreamForm: jest.fn(),
}));

jest.mock("../../src/features/dreamCard/dreamCard", () => ({
  DreamCard: jest.fn(),
}));

jest.mock("../../src/features/streakCard/streakCard", () => ({
  StreakCard: jest.fn(() => <div data-testid="streak-card" />),
}));

jest.mock("../../src/features/weekProgress/weekProgress", () => ({
  WeekProgress: jest.fn(() => <div data-testid="week-progress" />),
}));

jest.mock("../../src/services/authApi", () => ({
  useGetMeQuery: jest.fn(),
}));

jest.mock("../../src/services/dreamsApi", () => ({
  getApiErrorMessage: (error: unknown, fallback: string) => {
    if (
      typeof error === "object" &&
      error !== null &&
      "data" in error &&
      typeof error.data === "object" &&
      error.data !== null &&
      "message" in error.data &&
      typeof error.data.message === "string"
    ) {
      return error.data.message;
    }
    return fallback;
  },
  useDeleteDreamMutation: jest.fn(),
  useGetDreamsQuery: jest.fn(),
}));

const mockedUseGetMeQuery = jest.mocked(useGetMeQuery);
const mockedUseGetDreamsQuery = jest.mocked(useGetDreamsQuery);
const mockedUseDeleteDreamMutation = jest.mocked(useDeleteDreamMutation);
const mockedWelcomeBanner = jest.mocked(WelcomeBanner);
const mockedDreamCard = jest.mocked(DreamCard);
const mockedCreateDreamForm = jest.mocked(CreateDreamForm);
const mockDeleteUnwrap = jest.fn<() => Promise<void>>();
const mockDeleteDream = jest.fn((_id: string) => ({ unwrap: mockDeleteUnwrap }));

const dreamOne: Dream = {
  id: "dream-1",
  title: "Открыть кофейню",
  description: "Создать уютное место",
  image_url: null,
  target_date: "2027-06-15T00:00:00.000Z",
  progress: 35,
  dream_status: "active",
};

const dreamTwo: Dream = {
  id: "dream-2",
  title: "Выучить испанский",
  description: "Свободно говорить",
  image_url: "https://example.com/spanish.jpg",
  target_date: null,
  progress: 10,
  dream_status: "not_started",
};

const setDashboardState = ({
  dreams = [],
  isLoading = false,
  error,
  user,
}: {
  dreams?: Dream[];
  isLoading?: boolean;
  error?: unknown;
  user?: { email: string; first_name?: string | null };
} = {}) => {
  mockedUseGetMeQuery.mockReturnValue({
    data: user,
    refetch: jest.fn(),
  } as ReturnType<typeof useGetMeQuery>);
  mockedUseGetDreamsQuery.mockReturnValue({
    data: dreams,
    isLoading,
    error,
  } as unknown as ReturnType<typeof useGetDreamsQuery>);
  mockedUseDeleteDreamMutation.mockReturnValue([mockDeleteDream] as unknown as ReturnType<
    typeof useDeleteDreamMutation
  >);
};

const CurrentPath = () => {
  const location = useLocation();
  return <span data-testid="current-path">{location.pathname}</span>;
};

const renderDashboard = () =>
  render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <CurrentPath />
      <Dashboard />
    </MemoryRouter>,
  );

const formData: DreamFormData = {
  title: "Новая цель",
  description: "Описание",
  deadline: "2027-01-01",
  image: null,
  dream_status: "not_started",
};

describe("Главная страница пользователя", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDeleteUnwrap.mockResolvedValue(undefined);
    setDashboardState();

    mockedWelcomeBanner.mockImplementation(({ username, activeDreamsCount, onNewDreamClick }) => (
      <section>
        <span data-testid="welcome-username">{username}</span>
        <span data-testid="active-dreams-count">{activeDreamsCount}</span>
        <button type="button" onClick={onNewDreamClick}>
          Новая мечта
        </button>
      </section>
    ));

    mockedDreamCard.mockImplementation(
      ({
        dreamId,
        title,
        imageSrc,
        progress,
        targetDate,
        status,
        onContinueChat,
        onEdit,
        onDelete,
        isDeleting,
      }: DreamCardProps) => (
        <article data-testid={`dream-card-${dreamId}`}>
          <span>{title}</span>
          <span data-testid={`${dreamId}-image`}>{imageSrc}</span>
          <span data-testid={`${dreamId}-progress`}>{progress}</span>
          <span data-testid={`${dreamId}-date`}>{targetDate}</span>
          <span data-testid={`${dreamId}-status`}>{status}</span>
          <span data-testid={`${dreamId}-deleting`}>{String(isDeleting)}</span>
          <button type="button" onClick={onContinueChat}>
            Чат {dreamId}
          </button>
          <button type="button" onClick={onEdit}>
            Изменить {dreamId}
          </button>
          <button type="button" onClick={onDelete}>
            Удалить {dreamId}
          </button>
        </article>
      ),
    );

    mockedCreateDreamForm.mockImplementation(({ dream, onSubmit, onCancel }) => (
      <div data-testid="create-dream-form">
        <span data-testid="editing-dream-title">{dream?.title}</span>
        <button type="button" onClick={() => onSubmit?.(formData)}>
          Успешно сохранить форму
        </button>
        <button type="button" onClick={onCancel}>
          Отменить форму
        </button>
      </div>
    ));
  });

  it("показывает состояние загрузки мечт", () => {
    setDashboardState({ isLoading: true });

    renderDashboard();

    expect(screen.getByRole("status")).toHaveTextContent("Загружаем мечты...");
  });

  it("показывает ошибку загрузки", () => {
    setDashboardState({ error: { data: { message: "Сервер недоступен" } } });

    renderDashboard();

    expect(screen.getByRole("alert")).toHaveTextContent("Сервер недоступен");
  });

  it("показывает пустой список мечт и берёт имя из адреса почты", () => {
    setDashboardState({ user: { email: "anna@example.com" } });

    renderDashboard();

    expect(screen.getByText("Пока нет мечт. Создайте первую!")).toBeInTheDocument();
    expect(screen.getByTestId("welcome-username")).toHaveTextContent("anna");
    expect(screen.getByTestId("active-dreams-count")).toHaveTextContent("0");
  });

  it("показывает карточки мечт, имя пользователя и количество мечт", () => {
    setDashboardState({
      dreams: [dreamOne, dreamTwo],
      user: { email: "anna@example.com", first_name: "  Анна  " },
    });

    renderDashboard();

    expect(screen.getByTestId("welcome-username")).toHaveTextContent("Анна");
    expect(screen.getByTestId("active-dreams-count")).toHaveTextContent("2");
    expect(screen.getByTestId("dream-card-dream-1")).toBeInTheDocument();
    expect(screen.getByTestId("dream-card-dream-2")).toBeInTheDocument();
    expect(screen.getByTestId("dream-1-image")).toHaveTextContent("default-dream.jpg");
    expect(screen.getByTestId("dream-2-image")).toHaveTextContent(
      "https://example.com/spanish.jpg",
    );
    expect(screen.getByTestId("dream-1-date")).toHaveTextContent(
      new Intl.DateTimeFormat("ru-RU", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(new Date(2027, 5, 15)),
    );
    expect(screen.getByTestId("dream-2-date")).toHaveTextContent("Дата не указана");
    expect(screen.getByTestId("dream-1-progress")).toHaveTextContent("35");
    expect(screen.getByTestId("dream-1-status")).toHaveTextContent("active");
  });

  it("открывает форму создания мечты по кнопке в приветствии", () => {
    renderDashboard();

    fireEvent.click(screen.getByRole("button", { name: "Новая мечта" }));

    expect(screen.getByTestId("current-path")).toHaveTextContent("/dreamform");
  });

  it("переходит в чат выбранной мечты", () => {
    setDashboardState({ dreams: [dreamOne] });
    renderDashboard();

    fireEvent.click(screen.getByRole("button", { name: "Чат dream-1" }));

    expect(screen.getByTestId("current-path")).toHaveTextContent("/aboutDream/dream-1");
  });

  it("открывает форму редактирования выбранной мечты и закрывает её при отмене", () => {
    setDashboardState({ dreams: [dreamOne] });
    renderDashboard();

    fireEvent.click(screen.getByRole("button", { name: "Изменить dream-1" }));

    expect(screen.getByRole("dialog", { name: "Редактирование мечты" })).toBeInTheDocument();
    expect(screen.getByTestId("editing-dream-title")).toHaveTextContent("Открыть кофейню");

    fireEvent.click(screen.getByRole("button", { name: "Отменить форму" }));
    expect(screen.queryByRole("dialog", { name: "Редактирование мечты" })).not.toBeInTheDocument();
  });

  it("закрывает форму редактирования после успешного сохранения", () => {
    setDashboardState({ dreams: [dreamOne] });
    renderDashboard();

    fireEvent.click(screen.getByRole("button", { name: "Изменить dream-1" }));
    fireEvent.click(screen.getByRole("button", { name: "Успешно сохранить форму" }));

    expect(screen.queryByRole("dialog", { name: "Редактирование мечты" })).not.toBeInTheDocument();
  });

  it("открывает окно подтверждения удаления и закрывает его при отмене", () => {
    setDashboardState({ dreams: [dreamOne] });
    renderDashboard();

    fireEvent.click(screen.getByRole("button", { name: "Удалить dream-1" }));

    expect(screen.getByRole("alertdialog")).toHaveTextContent(
      "Хотите удалить мечту «Открыть кофейню»?",
    );
    fireEvent.click(screen.getByRole("button", { name: "Нет" }));

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(mockDeleteDream).not.toHaveBeenCalled();
  });

  it("удаляет мечту после подтверждения и показывает состояние загрузки", async () => {
    let resolveDelete: (() => void) | undefined;
    mockDeleteUnwrap.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveDelete = resolve;
        }),
    );
    setDashboardState({ dreams: [dreamOne, dreamTwo] });
    renderDashboard();

    fireEvent.click(screen.getByRole("button", { name: "Удалить dream-1" }));
    fireEvent.click(screen.getByRole("button", { name: "Да" }));

    expect(mockDeleteDream).toHaveBeenCalledWith("dream-1");
    expect(await screen.findByText("Удаление...")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Нет" })).toBeDisabled();
    expect(screen.getByTestId("dream-1-deleting")).toHaveTextContent("true");
    expect(screen.getByTestId("dream-2-deleting")).toHaveTextContent("false");

    resolveDelete?.();

    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    });
  });

  it("показывает ошибку и оставляет диалог открытым, если удаление не удалось", async () => {
    mockDeleteUnwrap.mockRejectedValue({
      data: { message: "Удаление временно недоступно" },
    });
    setDashboardState({ dreams: [dreamOne] });
    renderDashboard();

    fireEvent.click(screen.getByRole("button", { name: "Удалить dream-1" }));
    fireEvent.click(screen.getByRole("button", { name: "Да" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Удаление временно недоступно");
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
  });
});
