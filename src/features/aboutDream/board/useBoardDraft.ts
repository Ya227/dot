import React, { useRef, useState } from "react";

import {
  BOARD_WIDTH,
  BOARD_HEIGHT,
  MAX_ITEMS,
  MAX_PHOTO_LENGTH,
  initialItems,
  createId,
  boardError,
  fitToBoard,
} from "./boardModel";
import { getApiErrorMessage } from "../../../services/apiError";
import {
  DreamBoardItem as BoardItem,
  useGetDreamBoardQuery,
  useSaveDreamBoardMutation,
} from "../../../services/dreamsApi";
import { compressPhoto } from "../../../services/images";
import { logAboutDreamError } from "../aboutDreamLogger";

export function useBoardDraft(dreamId: string) {
  const {
    currentData: savedBoard,
    isSuccess: isBoardLoaded,
    isFetching: isBoardLoading,
    isError: isBoardLoadError,
    error: boardLoadError,
    refetch: reloadBoard,
  } = useGetDreamBoardQuery(dreamId);
  const [saveDreamBoard, { isLoading: isSaving }] = useSaveDreamBoardMutation();
  const initializedDream = useRef<string | null>(null);
  const [savedItems, setSavedItems] = useState<BoardItem[]>(initialItems);
  const [boardStatus, setBoardStatus] = useState("");
  const boardReady = isBoardLoaded && savedBoard !== undefined;

  const [activeSettingsId, setActiveSettingsId] = useState<string | null>(null);
  const [items, setItems] = useState<BoardItem[]>(initialItems);
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const canAdd = boardReady && !processingPhoto && items.length < MAX_ITEMS;
  // Every edit creates a new array. A pending save only acknowledges its own snapshot.
  const isDirty = items !== savedItems;
  React.useEffect(() => {
    if (!isDirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  React.useEffect(() => {
    if (isBoardLoadError) {
      logAboutDreamError("Board", "Не удалось загрузить доску мечты", { dreamId }, boardLoadError);
    }
  }, [boardLoadError, dreamId, isBoardLoadError]);

  React.useEffect(() => {
    if (!boardReady || !savedBoard || initializedDream.current === dreamId) return;
    initializedDream.current = dreamId;
    const loaded = savedBoard.isSaved ? savedBoard.items.map(fitToBoard) : initialItems;
    setSavedItems(loaded);
    setItems(loaded);
    setBoardStatus("");
  }, [boardReady, savedBoard, dreamId]);

  const saveBoard = async () => {
    const error = boardError(items);
    if (error) {
      setBoardStatus(error);
      return;
    }
    const snapshot = items;
    setBoardStatus("");
    try {
      await saveDreamBoard({ dreamId, items: snapshot }).unwrap();
      setSavedItems(snapshot);
      setBoardStatus("Доска сохранена");
    } catch (error) {
      logAboutDreamError(
        "Board",
        "Не удалось сохранить доску мечты",
        { dreamId, itemCount: snapshot.length },
        error,
      );
      setBoardStatus(getApiErrorMessage(error, "Не удалось сохранить доску"));
    }
  };

  const addItem = (type: BoardItem["type"]) => {
    const defaults: Record<BoardItem["type"], { content: string; title?: string; color?: string }> =
      {
        photo: { content: "", color: "#EFEFEF" },
        sticker: {
          content: "Добавьте свою мысль...",
          title: "Новая заметка",
          color: "rgba(255, 245, 217, 0.4)",
        },
        link: { content: "https://", title: "Название ссылки", color: "#FFFFFF" },
      };

    const item = defaults[type];
    const offset = (items.length * 18) % (BOARD_HEIGHT - 270);
    const newItem: BoardItem = {
      id: createId(),
      type,
      ...item,
      x: 80 + ((items.length * 18) % (BOARD_WIDTH - 360)),
      y: 80 + offset,
      width: type === "photo" ? 280 : 250,
      height: type === "sticker" ? 190 : 165,
      textColor: "#34312D",
      shape: type === "link" ? "none" : type === "photo" ? "rectangle" : "none",
    };

    setItems((prev) => [...prev, fitToBoard(newItem)]);
    setActiveSettingsId(null);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setBoardStatus("Выберите файл изображения");
      e.target.value = "";
      return;
    }

    setProcessingPhoto(true);
    try {
      const compressed = await compressPhoto(file);
      const currentLength = items.reduce(
        (sum, item) => sum + (item.type === "photo" ? item.content.length : 0),
        0,
      );
      if (currentLength + compressed.length > MAX_PHOTO_LENGTH) {
        setBoardStatus("Фото не помещается на доске. Уменьшите его или удалите другое фото");
        return;
      }
      setItems((prev) => [
        ...prev,
        fitToBoard({
          id: createId(),
          type: "photo",
          content: compressed,
          x: 120 + ((prev.length * 24) % (BOARD_WIDTH - 420)),
          y: 120,
          width: 280,
          height: 220,
          color: "#EFEFEF",
          shape: "rectangle",
        }),
      ]);
      setBoardStatus("");
    } catch (error) {
      logAboutDreamError(
        "Board",
        "Не удалось обработать изображение доски",
        { dreamId, fileName: file.name, fileType: file.type, fileSize: file.size },
        error,
      );
      setBoardStatus(error instanceof Error ? error.message : "Не удалось добавить фото");
    } finally {
      setProcessingPhoto(false);
      e.target.value = "";
    }
  };

  const updateItemProperty = <K extends keyof BoardItem>(
    id: string,
    key: K,
    value: BoardItem[K],
  ) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, [key]: value } : item)));
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
    setActiveSettingsId((current) => (current === id ? null : current));
  };

  return {
    items,
    setItems,
    boardReady,
    activeSettingsId,
    setActiveSettingsId,
    updateItemProperty,
    removeItem,
    canAdd,
    addItem,
    processingPhoto,
    handlePhotoUpload,
    saveBoard,
    isSaving,
    isBoardLoading,
    isBoardLoadError,
    reloadBoard,
    boardStatus,
    isDirty,
  };
}
