import "@testing-library/jest-dom/jest-globals";

import React from "react";

import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

import AboutDream from "../../src/pages/aboutDream/aboutDream";
import { useGetMeQuery } from "../../src/services/authApi";
import { useGetDreamQuery, useGetDreamsQuery } from "../../src/services/dreamsApi";

jest.mock("../../src/services/authApi", () => ({
  useGetMeQuery: jest.fn(),
}));

jest.mock("../../src/services/dreamsApi", () => ({
  useGetDreamQuery: jest.fn(),
  useGetDreamsQuery: jest.fn(),
}));

jest.mock("../../src/features/aboutDream/boardDream", () => ({
  DashboardDream: ({ dreamId }: { dreamId: string }) => (
    <div data-testid="dream-board">{dreamId}</div>
  ),
}));

jest.mock("../../src/features/aboutDream/createPlanDream", () => ({
  CreatePlanDream: () => null,
}));

jest.mock("../../src/features/aboutDream/editPlanDream", () => ({
  EditPlanDream: () => null,
}));

jest.mock("../../src/features/aboutDream/planChat", () => ({
  PlanChat: () => null,
}));

jest.mock("../../src/features/aboutDream/planDream", () => ({
  PlanDream: () => null,
}));

jest.mock("../../src/features/aboutDream/Resources", () => ({
  Resources: ({ dreamTitle, visible }: { dreamTitle: string; visible: boolean }) => (
    <div data-testid="dream-resources" data-visible={visible}>
      {dreamTitle}
    </div>
  ),
}));

const dream = {
  id: "dream-1",
  title: "Открыть кофейню",
  description: "Создать уютное место",
  progress: 35,
  stages: [],
};

const CurrentSearch = () => {
  const { search } = useLocation();
  return <span data-testid="current-search">{search}</span>;
};

const renderAboutDream = (initialEntry: string) =>
  render(
    <MemoryRouter
      initialEntries={[initialEntry]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <CurrentSearch />
      <Routes>
        <Route path="/aboutDream/:id" element={<AboutDream />} />
      </Routes>
    </MemoryRouter>,
  );

beforeEach(() => {
  jest.mocked(useGetMeQuery).mockReturnValue({
    data: undefined,
    refetch: jest.fn(),
  } as unknown as ReturnType<typeof useGetMeQuery>);
  jest.mocked(useGetDreamsQuery).mockReturnValue({
    data: [],
  } as unknown as ReturnType<typeof useGetDreamsQuery>);
  jest.mocked(useGetDreamQuery).mockReturnValue({
    data: dream,
    isLoading: false,
    error: undefined,
  } as unknown as ReturnType<typeof useGetDreamQuery>);
});

afterEach(() => {
  jest.clearAllMocks();
});

describe("AboutDream page", () => {
  it("opens the selected dream board and updates the tab query parameter", () => {
    renderAboutDream("/aboutDream/dream-1?tab=chat");

    fireEvent.click(screen.getByRole("button", { name: "Доска" }));

    expect(screen.getByTestId("dream-board")).toHaveTextContent("dream-1");
    expect(screen.getByTestId("current-search")).toHaveTextContent("?tab=board");
  });

  it("keeps resources mounted after opening and hides them when switching tabs", () => {
    renderAboutDream("/aboutDream/dream-1?tab=chat");

    expect(screen.queryByTestId("dream-resources")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Ресурсы" }));
    expect(screen.getByTestId("dream-resources")).toHaveTextContent("Открыть кофейню");
    expect(screen.getByTestId("dream-resources")).toHaveAttribute("data-visible", "true");

    fireEvent.click(screen.getByRole("button", { name: "Доска" }));
    expect(screen.getByTestId("dream-resources")).toHaveAttribute("data-visible", "false");
  });
});
