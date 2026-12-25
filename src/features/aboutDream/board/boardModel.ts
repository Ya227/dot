import type { DreamBoardItem as BoardItem } from "../../../services/dreamsApi";
export const createId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `item_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

export const BOARD_WIDTH = 1800;
export const BOARD_HEIGHT = 1100;

export function fitToBoard(item: BoardItem): BoardItem {
  const width = Math.min(BOARD_WIDTH, Math.max(80, item.width));
  const height = Math.min(BOARD_HEIGHT, Math.max(40, item.height));
  return {
    ...item,
    width,
    height,
    x: Math.max(0, Math.min(item.x, BOARD_WIDTH - width)),
    y: Math.max(0, Math.min(item.y, BOARD_HEIGHT - height)),
  };
}

export const initialItems: BoardItem[] = [
  {
    id: "i1",
    type: "sticker",
    title: "— Federico Fellini",
    content: "“A different language is a different vision of life.”",
    x: 54,
    y: 54,
    width: 270,
    height: 205,
    color: "#FFF5D9",
    textColor: "#34312D",
    shape: "none",
  },
  {
    id: "i2",
    type: "photo",
    content: "",
    x: 370,
    y: 65,
    width: 300,
    height: 230,
    shape: "rectangle",
    color: "#EFEFEF",
  },
  {
    id: "i3",
    type: "sticker",
    content: "Open sketchbook on a warm desk",
    x: 105,
    y: 340,
    width: 250,
    height: 155,
    color: "transparent",
    textColor: "#34312D",
    shape: "none",
  },
  {
    id: "i4",
    type: "sticker",
    title: "My why",
    content: "Connect freely, travel slowly, and feel at home anywhere.",
    x: 700,
    y: 360,
    width: 285,
    height: 190,
    color: "#EDE8FA",
    textColor: "#34312D",
    shape: "none",
  },
];

export const MAX_ITEMS = 100;
export const MAX_PHOTO_LENGTH = 6_000_000;

export function boardError(items: BoardItem[]) {
  if (items.length > MAX_ITEMS) return "На доске может быть не больше 100 элементов";
  if (
    items.some(
      (item) =>
        (item.title?.length ?? 0) > 1000 ||
        (item.type !== "photo" && item.content.length > 100_000),
    )
  ) {
    return "Сократите заголовок до 1000 символов и текст карточки до 100 000 символов";
  }
  const photos = items.reduce(
    (sum, item) => sum + (item.type === "photo" ? item.content.length : 0),
    0,
  );
  if (photos > MAX_PHOTO_LENGTH)
    return "Слишком много фотографий. Удалите часть фото или уменьшите их размер";
  if (new Blob([JSON.stringify({ items })]).size > 8 * 1024 * 1024)
    return "Размер доски превышает 8 МБ. Уменьшите объём данных";
  return "";
}
