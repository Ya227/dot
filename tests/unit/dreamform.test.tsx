import "@testing-library/jest-dom/jest-globals";

import React from "react";

import { afterEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";

import { CreateDreamForm, DreamFormData } from "../../src/features/createDreamForm/createDreamForm";
import { FormDreams } from "../../src/pages/dreamform";

jest.mock("../../src/features/createDreamForm/createDreamForm", () => ({
  CreateDreamForm: jest.fn(),
}));

const mockedCreateDreamForm = jest.mocked(CreateDreamForm);

const createdDream: DreamFormData = {
  title: "Открыть кофейню",
  description: "Создать уютное место",
  deadline: "2027-06-15",
  image: null,
  dream_status: "not_started",
};

const CurrentPath = () => {
  const location = useLocation();
  return <span data-testid="current-path">{location.pathname}</span>;
};

describe("FormDreams", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("переходит на dashboard после успешного создания мечты", () => {
    mockedCreateDreamForm.mockImplementation(({ onSubmit }) => (
      <button type="button" onClick={() => onSubmit?.(createdDream)}>
        Создать мечту
      </button>
    ));
    jest.spyOn(console, "log").mockImplementation(() => {});

    render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <CurrentPath />
        <FormDreams />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Создать мечту" }));

    expect(screen.getByTestId("current-path")).toHaveTextContent("/dashboard");
  });
});
