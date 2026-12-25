import React from "react";

import * as S from "../boardDream.styles";

import type { useBoardDraft } from "./useBoardDraft";
import type { useBoardInteractions } from "./useBoardInteractions";
import type {
  DreamBoardShape as ShapeType,
  DreamBoardItem as BoardItem,
} from "../../../services/dreamsApi";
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

const renderShapeLabel = (shape: ShapeType) =>
  ({
    rectangle: "▰  Прямоугольник",
    circle: "●  Круг",
    triangle: "▲  Треугольник",
    star: "★  Звезда",
    pentagon: "⬠  Пятиугольник",
    none: "✕ Без формы (Свободно)",
  })[shape];

type BoardItemProps = {
  item: BoardItem;
  activeTab: "color" | "bgColor" | "shape";
  setActiveTab: (tab: BoardItemProps["activeTab"]) => void;
} & Pick<
  ReturnType<typeof useBoardDraft>,
  "activeSettingsId" | "setActiveSettingsId" | "updateItemProperty" | "removeItem"
> &
  Pick<
    ReturnType<typeof useBoardInteractions>,
    "draggingId" | "handlePointerDown" | "handleResizeStart"
  >;

export function BoardItemView({
  item,
  activeTab,
  setActiveTab,
  activeSettingsId,
  setActiveSettingsId,
  updateItemProperty,
  removeItem,
  draggingId,
  handlePointerDown,
  handleResizeStart,
}: BoardItemProps) {
  const currentTextColor = item.textColor || "#34312D";
  const currentBgColor = item.color || "transparent";
  const isSticker = item.type === "sticker";
  const isPhoto = item.type === "photo";
  const isLink = item.type === "link";

  const shape: ShapeType = isLink ? "rectangle" : item.shape || (isPhoto ? "rectangle" : "none");

  const canChangeShape = isPhoto || isSticker;
  const showTextTab = !isPhoto;
  const showBgTab = !isPhoto;
  const isFreeForm = shape === "none";
  const isShaped = shape !== "none" && shape !== "rectangle";

  const settingsOpen = activeSettingsId === item.id;

  return (
    <S.DraggableCard
      style={{
        left: item.x,
        top: item.y,
        width: item.width,
        height: item.height,
        cursor: draggingId === item.id ? "grabbing" : "grab",
        overflow: settingsOpen ? "visible" : "hidden",
        filter:
          isShaped && !settingsOpen ? "drop-shadow(0 4px 10px rgba(35, 39, 65, 0.15))" : undefined,
      }}
      onPointerDown={(e) => handlePointerDown(item.id, e)}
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
                  updateItemProperty(item.id, "title", e.currentTarget.textContent || "")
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
                updateItemProperty(item.id, "content", e.currentTarget.textContent || "")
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
                href={item.content.startsWith("http") ? item.content : `https://${item.content}`}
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
                    updateItemProperty(item.id, activeTab === "color" ? "textColor" : "color", c)
                  }
                  $color={c}
                  $selected={(activeTab === "color" ? currentTextColor : currentBgColor) === c}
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
}
