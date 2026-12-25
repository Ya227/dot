/** @jest-environment jsdom */

import "@testing-library/jest-dom/jest-globals";

import { createElement } from "react";

import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

jest.mock("../../src/services/dreamsApi", () => ({
  useGetDreamChatQuery: jest.fn(),
  useSendChatMessageMutation: () => [mockSendMessage, { isLoading: false }],
  useConfirmChatPlanMutation: () => [jest.fn(), { isLoading: false }],
  useImportChatHistoryMutation: () => [jest.fn()],
}));

import { PlanChat } from "../../src/features/aboutDream/planChat";
import * as api from "../../src/services/dreamsApi";

const mockSendMessage = jest.fn();
const mockGetDreamChat = jest.mocked(api.useGetDreamChatQuery);

function renderChat() {
  render(
    createElement(PlanChat, {
      dreamId: "dream",
      dreamTitle: "Рисование",
      aiLocked: false,
      onAiAccessChange: jest.fn(),
      visible: true,
    }),
  );
}

describe("Чат о мечте", () => {
  beforeEach(() => {
    jest.resetAllMocks();
    HTMLElement.prototype.scrollIntoView = jest.fn();
    mockGetDreamChat.mockReturnValue({
      currentData: [
        { id: "1", role: "user", text: "## Мой вопрос" },
        {
          id: "2",
          role: "assistant",
          text: "## Визуализируйте результат\n\n**Важный совет**\n\n- Первый шаг\n- Второй шаг\n\nhttps://example.com/resource",
        },
      ],
      isError: false,
      refetch: jest.fn(),
    } as ReturnType<typeof api.useGetDreamChatQuery>);
  });

  it("отправляет вопрос по выбранной мечте и очищает поле ввода", async () => {
    const user = userEvent.setup();
    mockSendMessage.mockReturnValue({ unwrap: async () => [] });
    renderChat();
    const input = screen.getByRole("textbox", { name: "Ваше сообщение" });
    const send = screen.getByRole("button", { name: "Отправить сообщение" });

    await user.type(input, "   ");
    expect(send).toBeDisabled();
    await user.type(input, "С чего начать?  ");
    await user.click(send);

    expect(mockSendMessage).toHaveBeenCalledWith({
      dreamId: "dream",
      instruction: "С чего начать?",
    });
    expect(input).toHaveValue("");
    expect(send).toBeDisabled();
  });

  it("показывает ответ с заголовком, списком и ссылкой, сохраняя текст вопроса", () => {
    renderChat();
    expect(
      screen.getByRole("heading", { level: 2, name: "Визуализируйте результат" }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(
      screen.getByRole("link", { name: "https://example.com/resource" }).getAttribute("href"),
    ).toBe("https://example.com/resource");
    expect(screen.getByText("## Мой вопрос")).toBeInTheDocument();
  });

  it("показывает доступные сообщения и предупреждает о неполной истории", () => {
    mockGetDreamChat.mockReturnValue({
      currentData: [
        { id: "1", role: "user" },
        { id: "2", role: "assistant", text: "Корректное сообщение" },
        { id: "3", role: "assistant", text: "Сообщение с повреждённым планом", plan: {} },
      ],
      isError: false,
      refetch: jest.fn(),
    } as ReturnType<typeof api.useGetDreamChatQuery>);
    const errorLog = jest.spyOn(console, "error").mockImplementation(() => {});

    try {
      renderChat();
      expect(screen.getByText("Корректное сообщение")).toBeInTheDocument();
      expect(screen.getByText(/История чата пришла в неполном формате/)).toBeInTheDocument();
    } finally {
      errorLog.mockRestore();
    }
  });
});
