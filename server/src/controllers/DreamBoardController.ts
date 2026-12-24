import { Response } from "express";

import { AuthRequest } from "../middleware/auth";
import { DreamBoardItemType, DreamBoardModel, IDreamBoardItem } from "../models";

const isValidUuid = (value: unknown): value is string =>
  typeof value === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const ITEM_TYPES: DreamBoardItemType[] = ["photo", "sticker", "link"];
const SHAPES = ["rectangle", "circle", "triangle", "star", "pentagon", "none"];
const MAX_ITEMS = 100;
const MAX_PHOTO_DATA_LENGTH = 6_000_000;
const MAX_TEXT_LENGTH = 100_000;

const isValidBoardItem = (value: unknown): value is IDreamBoardItem => {
  if (!isRecord(value)) return false;
  if (
    typeof value.id !== "string" ||
    value.id.length === 0 ||
    value.id.length > 100 ||
    typeof value.type !== "string" ||
    !ITEM_TYPES.includes(value.type as DreamBoardItemType) ||
    typeof value.content !== "string" ||
    typeof value.x !== "number" ||
    !Number.isFinite(value.x) ||
    value.x < 0 ||
    value.x > 10_000 ||
    typeof value.y !== "number" ||
    !Number.isFinite(value.y) ||
    value.y < 0 ||
    value.y > 10_000 ||
    typeof value.width !== "number" ||
    !Number.isFinite(value.width) ||
    value.width < 40 ||
    value.width > 10_000 ||
    typeof value.height !== "number" ||
    !Number.isFinite(value.height) ||
    value.height < 40 ||
    value.height > 10_000
  ) {
    return false;
  }

  if (value.type === "photo") {
    if (
      value.content.length > MAX_PHOTO_DATA_LENGTH ||
      (value.content !== "" &&
        !/^data:image\/(?:jpeg|webp|png);base64,[A-Za-z0-9+/]+=*$/.test(value.content))
    ) {
      return false;
    }
  } else if (value.content.length > MAX_TEXT_LENGTH) {
    return false;
  }

  if (value.title !== undefined && (typeof value.title !== "string" || value.title.length > 1000)) {
    return false;
  }
  for (const colorField of ["color", "textColor"]) {
    const color = value[colorField];
    if (
      color !== undefined &&
      (typeof color !== "string" ||
        color.length > 100 ||
        !/^(#[\da-f]{3,8}|rgba?\([\d.,% ]+\)|transparent)$/i.test(color))
    ) {
      return false;
    }
  }
  if (
    value.shape !== undefined &&
    (typeof value.shape !== "string" || !SHAPES.includes(value.shape))
  ) {
    return false;
  }
  return true;
};

const getBoardItems = (value: unknown): IDreamBoardItem[] | undefined => {
  if (!Array.isArray(value) || value.length > MAX_ITEMS || !value.every(isValidBoardItem)) {
    return undefined;
  }
  const ids = new Set(value.map((item) => item.id));
  if (ids.size !== value.length) return undefined;
  const totalPhotoDataLength = value.reduce(
    (total, item) => total + (item.type === "photo" ? item.content.length : 0),
    0,
  );
  return totalPhotoDataLength <= MAX_PHOTO_DATA_LENGTH ? value : undefined;
};

export class DreamBoardController {
  static async getBoard(req: AuthRequest, res: Response) {
    try {
      const dreamId = req.params.id as string;
      if (!isValidUuid(dreamId)) {
        res.status(400).json({ message: "Некорректный идентификатор мечты" });
        return;
      }
      const items = await DreamBoardModel.findByDreamForUser(dreamId, req.user!.id);
      if (!items) {
        res.status(404).json({ message: "Мечта не найдена" });
        return;
      }
      res.status(200).json(items);
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Ошибка при получении доски мечты" });
    }
  }

  static async saveBoard(req: AuthRequest, res: Response) {
    try {
      const dreamId = req.params.id as string;
      if (!isValidUuid(dreamId)) {
        res.status(400).json({ message: "Некорректный идентификатор мечты" });
        return;
      }
      if (!isRecord(req.body)) {
        res.status(400).json({ message: "Тело запроса должно быть JSON-объектом" });
        return;
      }
      const items = getBoardItems(req.body.items);
      if (!items) {
        res.status(400).json({ message: "Проверьте данные карточек доски мечты" });
        return;
      }
      const savedItems = await DreamBoardModel.replaceForUser(dreamId, req.user!.id, items);
      if (!savedItems) {
        res.status(404).json({ message: "Мечта не найдена" });
        return;
      }
      res.status(200).json(savedItems);
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: "Ошибка при сохранении доски мечты" });
    }
  }
}
