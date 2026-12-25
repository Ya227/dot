import React, { useEffect, useRef } from "react";

import { MobileBackdrop, MobileClose, MobileDialog } from "./styles/mobileStats.styles";

interface MobileStatsDialogProps {
  label: string;
  onClose: () => void;
  children: React.ReactNode;
}

export function MobileStatsDialog({ label, onClose, children }: MobileStatsDialogProps) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const previous = document.activeElement;
    close.current?.focus();
    return () => {
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [onClose]);
  return (
    <MobileBackdrop
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <MobileDialog role="dialog" aria-modal="true" aria-label={label}>
        <MobileClose ref={close} type="button" aria-label="Закрыть" onClick={onClose}>
          ×
        </MobileClose>
        {children}
      </MobileDialog>
    </MobileBackdrop>
  );
}
