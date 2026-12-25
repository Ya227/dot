import { beforeEach, describe, expect, it, jest } from "@jest/globals";

jest.mock("../../server/src/models", () => ({
  DreamBoardModel: {
    findByDreamForUser: jest.fn(),
    replaceForUser: jest.fn(),
  },
}));

import { DreamBoardController } from "../../server/src/controllers/DreamBoardController";
import { DreamBoardModel } from "../../server/src/models";

import type { AuthRequest } from "../../server/src/middleware/auth";
import type { IDreamBoardItem } from "../../server/src/models/DreamBoard";
import type { Response } from "express";

const dreamId = "00000000-0000-4000-8000-000000000701";
const userId = "00000000-0000-4000-8000-000000000702";
const item: IDreamBoardItem = {
  id: "note-1",
  type: "sticker",
  content: "Текст мечты",
  title: "Заметка",
  x: 20,
  y: 35,
  width: 240,
  height: 160,
  color: "rgba(255, 245, 217, 0.4)",
  textColor: "#34312D",
  shape: "none",
};

function mockResponse() {
  const response = { status: jest.fn(), json: jest.fn() };
  response.status.mockReturnValue(response);
  return response;
}

const request = (body: unknown = { items: [item] }): AuthRequest =>
  ({
    params: { id: dreamId },
    user: { id: userId },
    body,
  }) as unknown as AuthRequest;

describe("Доска мечты", () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  it("возвращает доску только для владельца мечты", async () => {
    const board = { items: [item], isSaved: true };
    jest.mocked(DreamBoardModel.findByDreamForUser).mockResolvedValue(board);
    const response = mockResponse();

    await DreamBoardController.getBoard(request(), response as unknown as Response);

    expect(DreamBoardModel.findByDreamForUser).toHaveBeenCalledWith(dreamId, userId);
    expect(response.status).toHaveBeenCalledWith(200);
    expect(response.json).toHaveBeenCalledWith(board);
  });

  it("сохраняет текст, цвета и координаты карточек доски", async () => {
    const board = { items: [item], isSaved: true };
    jest.mocked(DreamBoardModel.replaceForUser).mockResolvedValue(board);
    const response = mockResponse();

    await DreamBoardController.saveBoard(request(), response as unknown as Response);

    expect(DreamBoardModel.replaceForUser).toHaveBeenCalledWith(dreamId, userId, [item]);
    expect(response.status).toHaveBeenCalledWith(200);
    expect(response.json).toHaveBeenCalledWith(board);
  });

  it("разрешает сохранить пустую доску", async () => {
    jest.mocked(DreamBoardModel.replaceForUser).mockResolvedValue({ items: [], isSaved: true });
    const response = mockResponse();

    await DreamBoardController.saveBoard(request({ items: [] }), response as unknown as Response);

    expect(DreamBoardModel.replaceForUser).toHaveBeenCalledWith(dreamId, userId, []);
    expect(response.status).toHaveBeenCalledWith(200);
  });

  it.each([
    ["дублирующиеся идентификаторы карточек", { items: [item, item] }],
    ["некорректные координаты", { items: [{ ...item, x: Number.NaN }] }],
    [
      "некорректные данные изображения",
      { items: [{ ...item, type: "photo", content: "raw-image" }] },
    ],
  ])("отклоняет %s до записи в базу данных", async (_description, body) => {
    const response = mockResponse();

    await DreamBoardController.saveBoard(request(body), response as unknown as Response);

    expect(response.status).toHaveBeenCalledWith(400);
    expect(DreamBoardModel.replaceForUser).not.toHaveBeenCalled();
  });

  it("возвращает 404, если мечта не принадлежит пользователю", async () => {
    jest.mocked(DreamBoardModel.replaceForUser).mockResolvedValue(undefined);
    const response = mockResponse();

    await DreamBoardController.saveBoard(request(), response as unknown as Response);

    expect(response.status).toHaveBeenCalledWith(404);
  });
});
