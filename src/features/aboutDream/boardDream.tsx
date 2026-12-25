import React, { useRef, useState, useCallback } from "react";

import { logAboutDreamError } from "./aboutDreamLogger";
import * as S from "./boardDream.styles";
import {
  DreamBoardItem,
  DreamBoardShape,
  getApiErrorMessage,
  useGetDreamBoardQuery,
  useSaveDreamBoardMutation,
} from "../../services/dreamsApi";

type ShapeType = DreamBoardShape;
type BoardItem = DreamBoardItem;

const createId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `item_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

const MIN_ZOOM = 25;
const MAX_ZOOM = 200;
const ZOOM_STEP = 25;
const BOARD_WIDTH = 1800;
const BOARD_HEIGHT = 1100;

const SHAPE_OPTIONS: ShapeType[] = ["rectangle", "circle", "triangle", "star", "pentagon", "none"];

const COLOR_PRESETS = [
  "#FFF5D9",
  "#EDE8FA",
  "#E8F5E9",
  "#FCE4EC",
  "#E3F2FD",
  "#FFF3E0",
  "#F3E5F5",
  "#E0F7FA",
  "#FFFFFF",
  "#34312D",
  "#FFCDD2",
  "#C8E6C9",
  "#BBDEFB",
  "#FFE0B2",
  "#D1C4E9",
];

const initialItems: BoardItem[] = [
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

const compressPhoto = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    const objectUrl = URL.createObjectURL(file);
    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");
      if (!context) {
        reject(new Error("Не удалось подготовить фото к сохранению"));
        return;
      }

      const maxDimension = 1400;
      const initialScale = Math.min(1, maxDimension / Math.max(image.width, image.height));
      let scale = initialScale;
      try {
        for (let attempt = 0; attempt < 5; attempt += 1) {
          canvas.width = Math.max(1, Math.round(image.width * scale));
          canvas.height = Math.max(1, Math.round(image.height * scale));
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          for (const quality of [0.78, 0.65, 0.52]) {
            const compressed = canvas.toDataURL("image/jpeg", quality);
            if (compressed.length <= 1_300_000) {
              resolve(compressed);
              return;
            }
          }
          scale *= 0.75;
        }
      } catch {
        reject(new Error("Не удалось сжать фото"));
        return;
      }
      reject(new Error("Фото слишком большое даже после сжатия"));
    };
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Не удалось прочитать файл изображения"));
    };
    image.src = objectUrl;
  });

interface DashboardDreamProps {
  dreamId: string;
}

export const DashboardDream: React.FC<DashboardDreamProps> = ({ dreamId }) => {
  const {
    currentData: savedBoard,
    isSuccess: isBoardLoaded,
    isFetching: isBoardLoading,
    isError: isBoardLoadError,
    error: boardLoadError,
    refetch: reloadBoard,
  } = useGetDreamBoardQuery(dreamId);
  const [saveDreamBoard, { isLoading: isSaving }] = useSaveDreamBoardMutation();
  const savedItemsRef = useRef<BoardItem[]>([]);
  const [boardStatus, setBoardStatus] = useState("");
  const boardReady = isBoardLoaded && savedBoard !== undefined;

  const [activeSettingsId, setActiveSettingsId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"color" | "bgColor" | "shape">("color");
  const [zoom, setZoom] = useState(100);
  const [items, setItems] = useState<BoardItem[]>(initialItems);
  const isDirty = JSON.stringify(items) !== JSON.stringify(savedItemsRef.current);

  React.useEffect(() => {
    if (isBoardLoadError) {
      logAboutDreamError("Board", "Не удалось загрузить доску мечты", { dreamId }, boardLoadError);
    }
  }, [boardLoadError, dreamId, isBoardLoadError]);

  React.useEffect(() => {
    if (!boardReady || !savedBoard) return;
    savedItemsRef.current = savedBoard.items.map((item) => ({ ...item }));
    setItems(savedBoard.isSaved ? savedBoard.items : initialItems);
    setBoardStatus("");
  }, [boardReady, savedBoard]);

  const boardRef = useRef<HTMLDivElement>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [resizingId, setResizingId] = useState<string | null>(null);
  const [resizeStart, setResizeStart] = useState({ x: 0, y: 0, w: 0, h: 0 });

  const saveBoard = async () => {
    const snapshot = items.map((item) => ({ ...item }));
    setBoardStatus("");
    try {
      await saveDreamBoard({ dreamId, items: snapshot }).unwrap();
      savedItemsRef.current = snapshot;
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
    const board = boardRef.current;
    const boardWidth = (board?.getBoundingClientRect().width || 1200) / (zoom / 100);
    const offset = items.length * 18;
    const newItem: BoardItem = {
      id: createId(),
      type,
      ...item,
      x: Math.max(16, Math.min(80 + offset, boardWidth - 260)),
      y: 80 + offset,
      width: type === "photo" ? 280 : 250,
      height: type === "sticker" ? 190 : 165,
      textColor: "#34312D",
      shape: type === "link" ? "none" : type === "photo" ? "rectangle" : "none",
    };

    setItems((prev) => [...prev, newItem]);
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

    try {
      const compressed = await compressPhoto(file);
      const board = boardRef.current;
      const boardWidth = (board?.getBoundingClientRect().width || 1200) / (zoom / 100);
      setItems((prev) => [
        ...prev,
        {
          id: createId(),
          type: "photo",
          content: compressed,
          x: Math.max(16, Math.min(120, boardWidth - 280)),
          y: 120,
          width: 280,
          height: 220,
          color: "#EFEFEF",
          shape: "rectangle",
        },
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
      e.target.value = "";
    }
  };

  const handlePointerDown = (id: string, e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest("input, textarea, select, button, a, .settings-menu, .resize-handle"))
      return;

    const item = items.find((entry) => entry.id === id);
    const boardRect = boardRef.current?.getBoundingClientRect();
    if (!item || !boardRect) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingId(id);
    setDragOffset({
      x: (e.clientX - boardRect.left) / (zoom / 100) - item.x,
      y: (e.clientY - boardRect.top) / (zoom / 100) - item.y,
    });
  };

  const handleResizeStart = (id: string, e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    const item = items.find((entry) => entry.id === id);
    if (!item) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setResizingId(id);
    setResizeStart({
      x: e.clientX,
      y: e.clientY,
      w: item.width,
      h: item.height,
    });
  };

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (resizingId && boardRef.current) {
        const dx = (e.clientX - resizeStart.x) / (zoom / 100);
        const dy = (e.clientY - resizeStart.y) / (zoom / 100);
        const newW = Math.max(80, resizeStart.w + dx);
        const newH = Math.max(40, resizeStart.h + dy);
        setItems((prev) =>
          prev.map((i) => (i.id === resizingId ? { ...i, width: newW, height: newH } : i)),
        );
        return;
      }

      if (!draggingId || !boardRef.current) return;
      const boardRect = boardRef.current.getBoundingClientRect();
      const currentItem = items.find((item) => item.id === draggingId);
      if (!currentItem) return;

      const maxX = Math.max(0, boardRect.width / (zoom / 100) - currentItem.width);
      const maxY = Math.max(0, boardRect.height / (zoom / 100) - currentItem.height);
      const x = Math.max(
        0,
        Math.min((e.clientX - boardRect.left) / (zoom / 100) - dragOffset.x, maxX),
      );
      const y = Math.max(
        0,
        Math.min((e.clientY - boardRect.top) / (zoom / 100) - dragOffset.y, maxY),
      );

      setItems((prev) => prev.map((item) => (item.id === draggingId ? { ...item, x, y } : item)));
    },
    [draggingId, dragOffset, resizingId, resizeStart, items, zoom],
  );

  const handlePointerEnd = () => {
    setDraggingId(null);
    setResizingId(null);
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

  const renderShapeLabel = (shape: ShapeType) =>
    ({
      rectangle: "▰  Прямоугольник",
      circle: "●  Круг",
      triangle: "▲  Треугольник",
      star: "★  Звезда",
      pentagon: "⬠  Пятиугольник",
      none: "✕ Без формы (Свободно)",
    })[shape];

  return (
    <S.DashboardContainer>
      <S.PageHeader>
        <div>
          <S.Eyebrow>Ваше пространство для мотивации</S.Eyebrow>
          <S.PageTitle>Доска мечты</S.PageTitle>
          <S.PageSubtitle>
            Собирайте идеи, сохраняйте вдохновение и создавайте планы.
          </S.PageSubtitle>
        </div>
      </S.PageHeader>

      <S.MainContent>
        <S.BoardFrame
          tabIndex={0}
          role="region"
          aria-label="Полотно доски мечты"
          style={{ pointerEvents: boardReady ? "auto" : "none" }}
        >
          <S.BoardTopline>
            <div>
              <S.BoardHint>Создавайте и меняйте карточки по своему желанию</S.BoardHint>
            </div>
            <S.ZoomControls aria-label="Масштаб доски">
              <S.ZoomButton
                type="button"
                onClick={() => setZoom((current) => Math.max(MIN_ZOOM, current - ZOOM_STEP))}
                disabled={zoom === MIN_ZOOM}
                aria-label="Уменьшить масштаб"
              >
                −
              </S.ZoomButton>
              <S.ZoomValue aria-live="polite">{zoom}%</S.ZoomValue>
              <S.ZoomButton
                type="button"
                onClick={() => setZoom((current) => Math.min(MAX_ZOOM, current + ZOOM_STEP))}
                disabled={zoom === MAX_ZOOM}
                aria-label="Увеличить масштаб"
              >
                +
              </S.ZoomButton>
            </S.ZoomControls>
          </S.BoardTopline>

          <S.BoardArea
            ref={boardRef}
            style={{
              zoom: zoom / 100,
              width: BOARD_WIDTH,
              height: BOARD_HEIGHT,
              flex: "none",
            }}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            onLostPointerCapture={handlePointerEnd}
            onClick={() => setActiveSettingsId(null)}
          >
            {items.map((item) => {
              const currentTextColor = item.textColor || "#34312D";
              const currentBgColor = item.color || "transparent";
              const isSticker = item.type === "sticker";
              const isPhoto = item.type === "photo";
              const isLink = item.type === "link";

              const shape: ShapeType = isLink
                ? "rectangle"
                : item.shape || (isPhoto ? "rectangle" : "none");

              const canChangeShape = isPhoto || isSticker;
              const showTextTab = !isPhoto;
              const showBgTab = !isPhoto;
              const isFreeForm = shape === "none";
              const isShaped = shape !== "none" && shape !== "rectangle";

              const settingsOpen = activeSettingsId === item.id;

              return (
                <S.DraggableCard
                  key={item.id}
                  style={{
                    left: item.x,
                    top: item.y,
                    width: item.width,
                    height: item.height,
                    cursor: draggingId === item.id ? "grabbing" : "grab",
                    background: "transparent",
                    border: "none",
                    boxShadow: "none",
                    padding: 0,
                    overflow: settingsOpen ? "visible" : "hidden",
                    filter:
                      isShaped && !settingsOpen
                        ? "drop-shadow(0 4px 10px rgba(35, 39, 65, 0.15))"
                        : undefined,
                  }}
                  onPointerDown={(e) => handlePointerDown(item.id, e)}
                  cardType={item.type}
                  bgColor="transparent"
                  shape="rectangle"
                  onClick={(e) => e.stopPropagation()}
                >
                  <S.CardActions>
                    <S.EditTriggerBtn
                      type="button"
                      onClick={() => {
                        setActiveSettingsId(activeSettingsId === item.id ? null : item.id);
                        setActiveTab(isPhoto ? "shape" : "color");
                      }}
                      title="Настройки карточки"
                      aria-label="Настройки карточки"
                    >
                      <span aria-hidden="true">⚙</span>
                    </S.EditTriggerBtn>
                    <S.DeleteBtn
                      type="button"
                      onClick={() => removeItem(item.id)}
                      title="Удалить карточку"
                      aria-label="Удалить карточку"
                    >
                      ×
                    </S.DeleteBtn>
                  </S.CardActions>

                  <S.ResizeHandle
                    className="resize-handle"
                    onPointerDown={(e) => handleResizeStart(item.id, e)}
                    title="Изменить размер"
                  />

                  <S.CardSurface
                    $bgColor={currentBgColor}
                    $shape={shape}
                    $isShaped={isShaped}
                    $isFreeForm={isFreeForm}
                    $isPhoto={isPhoto}
                  >
                    {isPhoto && (
                      <S.PhotoContainer $bgColor={currentBgColor || "#EFEFEF"}>
                        {item.content ? (
                          <S.PhotoImage src={item.content} alt="" draggable={false} />
                        ) : (
                          <S.PhotoPlaceholder>Фото</S.PhotoPlaceholder>
                        )}
                      </S.PhotoContainer>
                    )}

                    {isSticker && (
                      <S.TextContentWrap>
                        {isSticker && item.title != null && (
                          <S.StickerTitle
                            contentEditable
                            suppressContentEditableWarning
                            onBlur={(e) =>
                              updateItemProperty(
                                item.id,
                                "title",
                                e.currentTarget.textContent || "",
                              )
                            }
                            $color={currentTextColor}
                          >
                            {item.title}
                          </S.StickerTitle>
                        )}
                        <S.EditableText
                          contentEditable
                          suppressContentEditableWarning
                          onBlur={(e) =>
                            updateItemProperty(
                              item.id,
                              "content",
                              e.currentTarget.textContent || "",
                            )
                          }
                          $color={currentTextColor}
                        >
                          {item.content}
                        </S.EditableText>
                      </S.TextContentWrap>
                    )}

                    {isLink && (
                      <S.LinkContentWrap>
                        <S.LinkTitle
                          contentEditable
                          suppressContentEditableWarning
                          onBlur={(e) =>
                            updateItemProperty(item.id, "title", e.currentTarget.textContent || "")
                          }
                          $color={currentTextColor}
                        >
                          {item.title || "Ссылка"}
                        </S.LinkTitle>
                        <S.LinkInput
                          type="url"
                          value={item.content}
                          onChange={(e) => updateItemProperty(item.id, "content", e.target.value)}
                          onMouseDown={(e) => e.stopPropagation()}
                          placeholder="https://example.com"
                        />
                        {item.content && item.content !== "https://" && (
                          <S.LinkOpen
                            href={
                              item.content.startsWith("http")
                                ? item.content
                                : `https://${item.content}`
                            }
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            onMouseDown={(e) => e.stopPropagation()}
                          >
                            Открыть →
                          </S.LinkOpen>
                        )}
                      </S.LinkContentWrap>
                    )}
                  </S.CardSurface>

                  {activeSettingsId === item.id && (
                    <S.SettingsMenu className="settings-menu" onClick={(e) => e.stopPropagation()}>
                      <S.SettingsTabs>
                        {showTextTab && (
                          <S.SettingsTabBtn
                            type="button"
                            onClick={() => setActiveTab("color")}
                            $active={activeTab === "color"}
                          >
                            Текст
                          </S.SettingsTabBtn>
                        )}
                        {showBgTab && (
                          <S.SettingsTabBtn
                            type="button"
                            onClick={() => setActiveTab("bgColor")}
                            $active={activeTab === "bgColor"}
                          >
                            Фон
                          </S.SettingsTabBtn>
                        )}
                        {canChangeShape && (
                          <S.SettingsTabBtn
                            type="button"
                            onClick={() => setActiveTab("shape")}
                            $active={activeTab === "shape"}
                          >
                            Форма
                          </S.SettingsTabBtn>
                        )}
                      </S.SettingsTabs>

                      {(activeTab === "color" || activeTab === "bgColor") && (
                        <S.ColorGrid>
                          {COLOR_PRESETS.map((c) => (
                            <S.ColorSwatch
                              key={c}
                              type="button"
                              title={c}
                              onClick={() =>
                                updateItemProperty(
                                  item.id,
                                  activeTab === "color" ? "textColor" : "color",
                                  c,
                                )
                              }
                              $color={c}
                              $selected={
                                (activeTab === "color" ? currentTextColor : currentBgColor) === c
                              }
                            />
                          ))}
                          {activeTab === "bgColor" && isSticker && (
                            <S.TransparentSwatch
                              type="button"
                              title="Прозрачный"
                              onClick={() => updateItemProperty(item.id, "color", "transparent")}
                              $selected={currentBgColor === "transparent"}
                            />
                          )}
                        </S.ColorGrid>
                      )}

                      {activeTab === "shape" && canChangeShape && (
                        <S.ShapeList>
                          {SHAPE_OPTIONS.map((s) => (
                            <S.ShapeOptionBtn
                              key={s}
                              type="button"
                              onClick={() => updateItemProperty(item.id, "shape", s)}
                              $selected={(item.shape || (isPhoto ? "rectangle" : "none")) === s}
                            >
                              {renderShapeLabel(s)}
                            </S.ShapeOptionBtn>
                          ))}
                        </S.ShapeList>
                      )}
                    </S.SettingsMenu>
                  )}
                </S.DraggableCard>
              );
            })}
          </S.BoardArea>
        </S.BoardFrame>

        <S.SidePanel>
          <S.SidePanelTitle>Добавить</S.SidePanelTitle>

          <S.SideBtn type="button" onClick={() => addItem("sticker")} disabled={!boardReady}>
            <span style={{ fontSize: 16 }}>Aa</span> Заметка
          </S.SideBtn>

          <S.SideUploadLabel $disabled={!boardReady}>
            <span style={{ fontSize: 16 }}>🖼</span> Фото
            <input
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              disabled={!boardReady}
            />
          </S.SideUploadLabel>

          <S.SideBtn type="button" onClick={() => addItem("link")} disabled={!boardReady}>
            <span style={{ fontSize: 16 }}>🔗</span> Ссылка
          </S.SideBtn>
          <S.SideSaveButton
            type="button"
            onClick={saveBoard}
            disabled={!boardReady || isBoardLoading || isSaving}
          >
            {isSaving ? "Сохраняем..." : "Сохранить"}
          </S.SideSaveButton>
          {isBoardLoadError && !boardReady && (
            <S.BoardStatus role="alert">
              Не удалось загрузить доску.{" "}
              <button type="button" onClick={() => reloadBoard()}>
                Повторить
              </button>
            </S.BoardStatus>
          )}
          {isBoardLoading && !boardReady && <S.BoardStatus>Загружаем доску...</S.BoardStatus>}
          {boardStatus && (
            <S.BoardStatus
              role={boardStatus === "Доска сохранена" ? "status" : "alert"}
              $success={boardStatus === "Доска сохранена"}
            >
              {boardStatus === "Доска сохранена" && isDirty
                ? "Есть несохраненные изменения"
                : boardStatus}
            </S.BoardStatus>
          )}
        </S.SidePanel>
      </S.MainContent>
    </S.DashboardContainer>
  );
};
