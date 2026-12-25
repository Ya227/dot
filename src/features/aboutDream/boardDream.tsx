import React, { useState } from "react";

import { BoardItemView } from "./board/BoardItemView";
import { BOARD_WIDTH, BOARD_HEIGHT } from "./board/boardModel";
import { BoardToolbar } from "./board/BoardToolbar";
import { useBoardDraft } from "./board/useBoardDraft";
import { useBoardInteractions } from "./board/useBoardInteractions";
import * as S from "./boardDream.styles";
const MIN_ZOOM = 25;
const MAX_ZOOM = 200;
const ZOOM_STEP = 25;
interface DashboardDreamProps {
  dreamId: string;
}

export const DashboardDream: React.FC<DashboardDreamProps> = ({ dreamId }) => {
  const [activeTab, setActiveTab] = useState<"color" | "bgColor" | "shape">("color");
  const [zoom, setZoom] = useState(100);

  const draft = useBoardDraft(dreamId);
  const {
    items,
    setItems,
    boardReady,
    activeSettingsId,
    setActiveSettingsId,
    removeItem,
    updateItemProperty,
  } = draft;
  const {
    boardRef,
    draggingId,
    handlePointerDown,
    handleResizeStart,
    handlePointerMove,
    handlePointerEnd,
  } = useBoardInteractions(items, setItems, zoom);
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
            {items.map((item) => (
              <BoardItemView
                key={item.id}
                item={item}
                activeTab={activeTab}
                setActiveTab={setActiveTab}
                activeSettingsId={activeSettingsId}
                setActiveSettingsId={setActiveSettingsId}
                removeItem={removeItem}
                updateItemProperty={updateItemProperty}
                draggingId={draggingId}
                handlePointerDown={handlePointerDown}
                handleResizeStart={handleResizeStart}
              />
            ))}
          </S.BoardArea>
        </S.BoardFrame>

        <BoardToolbar draft={draft} />
      </S.MainContent>
    </S.DashboardContainer>
  );
};
