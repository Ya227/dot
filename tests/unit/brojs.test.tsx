import React from "react";

import { describe, expect, it, jest } from "@jest/globals";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import { appPath, features } from "../../src/brojs";
import { Navbar } from "../../src/features/navbar";
import AboutDream from "../../src/pages/aboutDream/aboutDream";
import { API_BASE_URL } from "../../src/services/apiBaseUrl";

jest.mock("@brojs/cli", () => ({
  getNavigationValue: (key: string) => ({ "dot.main": "/demo" })[key],
  getConfigValue: (key: string) => ({ "dot.api": "/demo-api" })[key],
  getFeatures: (pkg: string) =>
    pkg === "dot" ? { habits: "false", board: { value: "true" }, chat: { value: "false" } } : {},
}));
jest.mock("../../src/services/authApi", () => ({
  getAccessToken: () => null,
  useGetMeQuery: () => ({}),
}));
jest.mock("../../src/services/dreamsApi", () => ({
  useGetDreamsQuery: () => ({}),
  useGetDreamQuery: () => ({ data: { title: "Мечта", stages: [], progress: 0 } }),
}));
jest.mock("../../src/features/aboutDream/planDream", () => ({ PlanDream: () => "Мой план" }));
jest.mock("../../src/features/aboutDream/boardDream", () => ({
  DashboardDream: () => "Моя доска",
}));
jest.mock("../../src/features/aboutDream/planChat", () => ({ PlanChat: () => "Скрытый чат" }));
jest.mock("../../src/features/aboutDream/Resources", () => ({
  Resources: () => "Скрытые ресурсы",
}));

describe("Настройки приложения в BroJS", () => {
  it("определяет адреса приложения и сервера и доступность разделов по настройкам", () => {
    expect(appPath).toBe("/demo");
    expect(API_BASE_URL).toBe(window.location.origin + "/demo-api/");
    expect(features).toEqual({ habits: false, board: true, chat: false, resources: false });
  });

  it.each([
    ["чат", "chat"],
    ["ресурсы", "resources"],
    ["доску", "board"],
  ])("учитывает настройки доступа при переходе по прямой ссылке на %s", (_, tab) => {
    render(
      <MemoryRouter initialEntries={["/aboutDream/1?tab=" + tab]}>
        <Navbar />
        <Routes>
          <Route path="/aboutDream/:id" element={<AboutDream />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.queryByText("Привычки")).toBeNull();
    expect(screen.queryByText("Чат")).toBeNull();
    expect(screen.queryByText("Ресурсы")).toBeNull();
    expect(screen.queryByText("Скрытый чат")).toBeNull();
    expect(screen.queryByText("Скрытые ресурсы")).toBeNull();
    expect(screen.getByText(tab === "board" ? "Моя доска" : "Мой план")).toBeTruthy();
  });
});
