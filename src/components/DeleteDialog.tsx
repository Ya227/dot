import React, { useId, useRef, useEffect } from "react";

import * as S from "./styles/dialogs.styles";
import { SmallSpinner } from "./styles/spinners.styles";

interface DeleteDialogProps {
  kind: "habit" | "dream";
  title: string;
  isDeleting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function DeleteDialog({ kind, title, isDeleting, onConfirm, onCancel }: DeleteDialogProps) {
  const label = useId();
  const description = useId();
  const cancel = useRef<HTMLButtonElement>(null);
  const confirm = useRef<HTMLButtonElement>(null);
  const habit = kind === "habit";
  const Backdrop = habit ? S.ModalBackdrop : S.DreamBackdrop;
  const Dialog = habit ? S.HabitDialog : S.ConfirmDialog;
  const Actions = habit ? S.HabitActions : S.ConfirmActions;
  useEffect(() => {
    const previous = document.activeElement;
    cancel.current?.focus();
    return () => {
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);
  return (
    <Backdrop
      role="presentation"
      onMouseDown={(event) => {
        if (!isDeleting && event.target === event.currentTarget) onCancel();
      }}
    >
      <Dialog
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={label}
        aria-describedby={description}
        onKeyDown={(event) => {
          if (isDeleting) return;
          if (event.key === "Escape") onCancel();
          if (event.key === "Tab") {
            event.preventDefault();
            (event.target === cancel.current ? confirm : cancel).current?.focus();
          }
        }}
      >
        <S.ConfirmTitle id={label}>dot уточняет</S.ConfirmTitle>
        <S.ConfirmText id={description}>
          Хотите удалить {habit ? "привычку" : "мечту"} «{title}»?
        </S.ConfirmText>
        <Actions>
          <S.ConfirmCancelButton
            ref={cancel}
            type="button"
            onClick={onCancel}
            disabled={isDeleting}
          >
            Нет
          </S.ConfirmCancelButton>
          <S.ConfirmDeleteButton
            ref={confirm}
            type="button"
            onClick={onConfirm}
            disabled={isDeleting}
          >
            {isDeleting ? (
              <>
                <SmallSpinner />
                Удаление...
              </>
            ) : (
              "Да"
            )}
          </S.ConfirmDeleteButton>
        </Actions>
      </Dialog>
    </Backdrop>
  );
}
