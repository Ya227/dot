import React from "react";

import { MAX_ITEMS } from "./boardModel";
import * as S from "../boardDream.styles";

import type { useBoardDraft } from "./useBoardDraft";

export function BoardToolbar({ draft }: { draft: ReturnType<typeof useBoardDraft> }) {
  const {
    items,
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
    boardReady,
  } = draft;
  return (
    <S.SidePanel>
      <S.SidePanelTitle>Добавить</S.SidePanelTitle>

      <S.SideBtn type="button" onClick={() => addItem("sticker")} disabled={!canAdd}>
        <span style={{ fontSize: 16 }}>Aa</span> Заметка
      </S.SideBtn>

      <S.SideUploadLabel $disabled={!canAdd}>
        <span style={{ fontSize: 16 }}>🖼</span> Фото
        <input type="file" accept="image/*" onChange={handlePhotoUpload} disabled={!canAdd} />
      </S.SideUploadLabel>

      <S.SideBtn type="button" onClick={() => addItem("link")} disabled={!canAdd}>
        <span style={{ fontSize: 16 }}>🔗</span> Ссылка
      </S.SideBtn>
      {items.length >= MAX_ITEMS && (
        <S.BoardStatus>Достигнут лимит в {MAX_ITEMS} элементов</S.BoardStatus>
      )}
      {processingPhoto && <S.BoardStatus>Обработка фото...</S.BoardStatus>}
      <S.SideSaveButton
        type="button"
        onClick={saveBoard}
        disabled={!boardReady || isBoardLoading || isSaving || processingPhoto}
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
      {isDirty && !boardStatus && !isSaving && (
        <S.BoardStatus role="status">Есть несохраненные изменения</S.BoardStatus>
      )}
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
  );
}
