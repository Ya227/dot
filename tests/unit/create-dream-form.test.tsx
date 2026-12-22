import "@testing-library/jest-dom/jest-globals";

import React from "react";

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import CustomCalendar from "../../src/components/customCalendar/customCalendar";
import CustomSelector from "../../src/components/customSelector/customSelector";
import { CreateDreamForm } from "../../src/features/createDreamForm/createDreamForm";
import {
  CreateDreamInput,
  Dream,
  UpdateDreamInput,
  useCreateDreamMutation,
  useUpdateDreamMutation,
} from "../../src/services/dreamsApi";

jest.mock("../../src/components/customCalendar/customCalendar", () => ({
  __esModule: true,
  default: jest.fn(),
}));

jest.mock("../../src/components/customSelector/customSelector", () => ({
  __esModule: true,
  default: jest.fn(),
}));

jest.mock("../../src/services/dreamsApi", () => {
  return {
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
    useCreateDreamMutation: jest.fn(),
    useUpdateDreamMutation: jest.fn(),
  };
});

const mockedCreateDreamMutation = jest.mocked(useCreateDreamMutation);
const mockedUpdateDreamMutation = jest.mocked(useUpdateDreamMutation);
const mockCreateUnwrap = jest.fn<() => Promise<void>>();
const mockUpdateUnwrap = jest.fn<() => Promise<void>>();
const mockCreateDream = jest.fn((_input: CreateDreamInput) => ({ unwrap: mockCreateUnwrap }));
const mockUpdateDream = jest.fn((_input: UpdateDreamInput) => ({ unwrap: mockUpdateUnwrap }));

const existingDream: Dream = {
  id: "dream-123",
  title: "Открыть кофейню",
  description: "Создать уютное место",
  image_url: "https://example.com/cover.jpg",
  target_date: "2027-06-15T00:00:00.000Z",
  progress: 25,
  dream_status: "active",
};

const setupMutationHooks = ({
  isCreating = false,
  isUpdating = false,
}: {
  isCreating?: boolean;
  isUpdating?: boolean;
} = {}) => {
  mockCreateUnwrap.mockResolvedValue(undefined);
  mockUpdateUnwrap.mockResolvedValue(undefined);
  mockedCreateDreamMutation.mockReturnValue([
    mockCreateDream,
    { isLoading: isCreating },
  ] as unknown as ReturnType<typeof useCreateDreamMutation>);
  mockedUpdateDreamMutation.mockReturnValue([
    mockUpdateDream,
    { isLoading: isUpdating },
  ] as unknown as ReturnType<typeof useUpdateDreamMutation>);
};

const getFileInput = (): HTMLInputElement => {
  const input = document.querySelector<HTMLInputElement>('input[type="file"]');
  if (!input) {
    throw new Error("Не найдено поле загрузки изображения");
  }
  return input;
};

describe("CreateDreamForm", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    setupMutationHooks();

    jest
      .mocked(CustomCalendar)
      .mockImplementation(({ ariaLabel, value, onChange }) => (
        <input
          aria-label={ariaLabel}
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
        />
      ));

    jest.mocked(CustomSelector).mockImplementation(({ ariaLabel, value, options, onChange }) => (
      <select
        aria-label={ariaLabel}
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    ));
  });

  it("отображает пустую форму для создания мечты", () => {
    render(<CreateDreamForm />);

    expect(screen.getByText("Создать новую мечту")).toBeInTheDocument();
    expect(screen.getByLabelText("Название мечты")).toHaveValue("");
    expect(screen.getByLabelText("Описание и цели")).toHaveValue("");
    expect(screen.getByLabelText("Планируемая дата достижения")).toHaveValue("");
    expect(screen.getByLabelText("Статус мечты")).toHaveValue("not_started");
    expect(screen.getByRole("button", { name: "Создать мечту ✨" })).toBeInTheDocument();
  });

  it("заполняет форму данными существующей мечты", () => {
    render(<CreateDreamForm dream={existingDream} />);

    expect(screen.getByText("Редактировать мечту")).toBeInTheDocument();
    expect(screen.getByLabelText("Название мечты")).toHaveValue("Открыть кофейню");
    expect(screen.getByLabelText("Описание и цели")).toHaveValue("Создать уютное место");
    expect(screen.getByLabelText("Планируемая дата достижения")).toHaveValue("2027-06-15");
    expect(screen.getByLabelText("Статус мечты")).toHaveValue("active");
    expect(screen.getByRole("img", { name: "Preview" })).toHaveAttribute(
      "src",
      "https://example.com/cover.jpg",
    );
    expect(screen.getByRole("button", { name: "Сохранить изменения" })).toBeInTheDocument();
  });

  it("показывает ошибки валидации и не вызывает mutation при пустой форме", () => {
    render(<CreateDreamForm />);

    fireEvent.click(screen.getByRole("button", { name: "Создать мечту ✨" }));

    expect(screen.getByText("Введите название мечты")).toBeInTheDocument();
    expect(screen.getByText("Заполните описание мечты")).toBeInTheDocument();
    expect(screen.getByText("Укажите планируемый дедлайн")).toBeInTheDocument();
    expect(mockCreateDream).not.toHaveBeenCalled();
  });

  it("очищает ошибку поля после его исправления", () => {
    render(<CreateDreamForm />);

    fireEvent.click(screen.getByRole("button", { name: "Создать мечту ✨" }));
    fireEvent.change(screen.getByLabelText("Название мечты"), {
      target: { value: "Путешествовать" },
    });

    expect(screen.queryByText("Введите название мечты")).not.toBeInTheDocument();
  });

  it("создает мечту, уведомляет onSubmit и очищает форму после успеха", async () => {
    const onSubmit = jest.fn();
    render(<CreateDreamForm onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText("Название мечты"), {
      target: { value: "Путешествовать" },
    });
    fireEvent.change(screen.getByLabelText("Описание и цели"), {
      target: { value: "Увидеть новые страны" },
    });
    fireEvent.change(screen.getByLabelText("Планируемая дата достижения"), {
      target: { value: "2027-08-01" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Создать мечту ✨" }));

    await waitFor(() => {
      expect(mockCreateDream).toHaveBeenCalledWith({
        title: "Путешествовать",
        description: "Увидеть новые страны",
        target_date: "2027-08-01",
        image_url: null,
      });
    });
    expect(onSubmit).toHaveBeenCalledWith({
      title: "Путешествовать",
      description: "Увидеть новые страны",
      deadline: "2027-08-01",
      image: null,
      dream_status: "not_started",
    });
    expect(await screen.findByText("Мечта успешно сохранена!")).toBeInTheDocument();
    expect(screen.getByLabelText("Название мечты")).toHaveValue("");
    expect(screen.getByLabelText("Описание и цели")).toHaveValue("");
    expect(screen.getByLabelText("Планируемая дата достижения")).toHaveValue("");
  });

  it("обновляет существующую мечту с выбранным статусом", async () => {
    const onSubmit = jest.fn();
    render(<CreateDreamForm dream={existingDream} onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText("Статус мечты"), {
      target: { value: "completed" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Сохранить изменения" }));

    await waitFor(() => {
      expect(mockUpdateDream).toHaveBeenCalledWith({
        id: "dream-123",
        title: "Открыть кофейню",
        description: "Создать уютное место",
        target_date: "2027-06-15",
        image_url: "https://example.com/cover.jpg",
        dream_status: "completed",
      });
    });
    expect(onSubmit).toHaveBeenCalledWith({
      title: "Открыть кофейню",
      description: "Создать уютное место",
      deadline: "2027-06-15",
      image: null,
      dream_status: "completed",
    });
    expect(await screen.findByText("Изменения сохранены!")).toBeInTheDocument();
  });

  it("показывает сообщение API при ошибке сохранения", async () => {
    mockCreateUnwrap.mockRejectedValue({
      data: { message: "Не удалось создать мечту" },
    });
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
    render(<CreateDreamForm />);

    fireEvent.change(screen.getByLabelText("Название мечты"), {
      target: { value: "Путешествовать" },
    });
    fireEvent.change(screen.getByLabelText("Описание и цели"), {
      target: { value: "Увидеть новые страны" },
    });
    fireEvent.change(screen.getByLabelText("Планируемая дата достижения"), {
      target: { value: "2027-08-01" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Создать мечту ✨" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Не удалось создать мечту");
    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it.each([
    ["text/plain", "Выберите изображение в формате JPG, PNG или WebP."],
    ["image/gif", "Выберите изображение в формате JPG, PNG или WebP."],
  ])("отклоняет неподдерживаемый тип изображения %s", (type, errorMessage) => {
    render(<CreateDreamForm />);
    const file = new File(["image"], "cover.gif", { type });

    fireEvent.change(getFileInput(), {
      target: { files: [file] },
    });

    expect(screen.getByRole("alert")).toHaveTextContent(errorMessage);
    expect(screen.queryByRole("img", { name: "Preview" })).not.toBeInTheDocument();
  });

  it("отклоняет изображение размером больше пяти мегабайт", () => {
    render(<CreateDreamForm />);
    const file = new File([new Uint8Array(5 * 1024 * 1024 + 1)], "cover.png", {
      type: "image/png",
    });

    fireEvent.change(getFileInput(), {
      target: { files: [file] },
    });

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Размер изображения не должен превышать 5 МБ.",
    );
    expect(screen.queryByRole("img", { name: "Preview" })).not.toBeInTheDocument();
  });

  it("показывает состояние загрузки и отключает кнопки во время сохранения", () => {
    setupMutationHooks({ isCreating: true });
    render(<CreateDreamForm onCancel={jest.fn()} />);

    expect(screen.getByRole("button", { name: "Сохраняем..." })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Отмена" })).toBeDisabled();
  });

  it("вызывает onCancel при нажатии на кнопку отмены", () => {
    const onCancel = jest.fn();
    render(<CreateDreamForm onCancel={onCancel} />);

    fireEvent.click(screen.getByRole("button", { name: "Отмена" }));

    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
