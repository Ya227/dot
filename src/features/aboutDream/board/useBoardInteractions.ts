import { useRef, useState, useCallback } from "react";

import { BOARD_WIDTH, BOARD_HEIGHT, fitToBoard } from "./boardModel";

import type { DreamBoardItem as BoardItem } from "../../../services/dreamsApi";

export function useBoardInteractions(
  items: BoardItem[],
  setItems: React.Dispatch<React.SetStateAction<BoardItem[]>>,
  zoom: number,
) {
  const boardRef = useRef<HTMLDivElement>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [resizingId, setResizingId] = useState<string | null>(null);
  const [resizeStart, setResizeStart] = useState({ x: 0, y: 0, w: 0, h: 0 });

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
          prev.map((i) =>
            i.id === resizingId
              ? {
                  ...i,
                  width: Math.min(newW, BOARD_WIDTH - i.x),
                  height: Math.min(newH, BOARD_HEIGHT - i.y),
                }
              : i,
          ),
        );
        return;
      }

      if (!draggingId || !boardRef.current) return;
      const boardRect = boardRef.current.getBoundingClientRect();
      const currentItem = items.find((item) => item.id === draggingId);
      if (!currentItem) return;

      const x = (e.clientX - boardRect.left) / (zoom / 100) - dragOffset.x;
      const y = (e.clientY - boardRect.top) / (zoom / 100) - dragOffset.y;
      setItems((prev) =>
        prev.map((item) => (item.id === draggingId ? fitToBoard({ ...item, x, y }) : item)),
      );
    },
    [draggingId, dragOffset, resizingId, resizeStart, items, zoom],
  );

  const handlePointerEnd = () => {
    setDraggingId(null);
    setResizingId(null);
  };

  return {
    boardRef,
    draggingId,
    handlePointerDown,
    handleResizeStart,
    handlePointerMove,
    handlePointerEnd,
  };
}
