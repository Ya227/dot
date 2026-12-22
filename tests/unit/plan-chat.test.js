/** @jest-environment jsdom */

const { beforeEach, describe, expect, it } = require("@jest/globals");
const { createElement } = require("react");
const { render, screen } = require("@testing-library/react");

jest.mock("../../src/services/dreamsApi", () => ({
  useGetDreamChatQuery: jest.fn(),
  useSendChatMessageMutation: jest.fn(),
  useConfirmChatPlanMutation: jest.fn(),
  useImportChatHistoryMutation: jest.fn(),
}));

const { PlanChat } = require("../../src/features/aboutDream/planChat");
const api = require("../../src/services/dreamsApi");

describe("Отображение истории чата", () => {
  beforeEach(() => {
    jest.resetAllMocks();
    HTMLElement.prototype.scrollIntoView = jest.fn();
    api.useGetDreamChatQuery.mockReturnValue({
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
    });
    api.useSendChatMessageMutation.mockReturnValue([jest.fn(), { isLoading: false }]);
    api.useConfirmChatPlanMutation.mockReturnValue([jest.fn(), { isLoading: false }]);
    api.useImportChatHistoryMutation.mockReturnValue([jest.fn()]);
  });

  it("отображает сохранённый Markdown как заголовки, выделение, список и ссылки", () => {
    render(
      createElement(PlanChat, {
        dreamId: "dream",
        dreamTitle: "Рисование",
        aiLocked: false,
        onAiAccessChange: jest.fn(),
        visible: true,
      }),
    );
    expect(
      screen.getByRole("heading", { level: 2, name: "Визуализируйте результат" }),
    ).toBeTruthy();
    expect(screen.getByText("Важный совет").tagName).toBe("STRONG");
    expect(screen.getByRole("list").children).toHaveLength(2);
    expect(
      screen.getByRole("link", { name: "https://example.com/resource" }).getAttribute("href"),
    ).toBe("https://example.com/resource");
    expect(screen.getByText("## Мой вопрос")).toBeTruthy();
  });
});
