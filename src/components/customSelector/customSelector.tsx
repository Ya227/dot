import React, { useEffect, useId, useRef, useState } from "react";

import * as S from "./customSelector.styles";

export interface CustomSelectorOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface CustomSelectorProps {
  id?: string;
  value: string;
  options: CustomSelectorOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  hasError?: boolean;
  ariaLabel?: string;
}

export const CustomSelector: React.FC<CustomSelectorProps> = ({
  id,
  value,
  options,
  onChange,
  placeholder = "Выберите значение",
  disabled = false,
  hasError = false,
  ariaLabel,
}) => {
  const generatedId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const selected = options.find((option) => option.value === value);

  useEffect(() => {
    if (!isOpen) return;

    const handleOutsideClick = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [isOpen]);

  const chooseOption = (option: CustomSelectorOption) => {
    if (option.disabled) return;
    onChange(option.value);
    setIsOpen(false);
  };

  return (
    <S.SelectorRoot ref={rootRef}>
      <S.SelectorButton
        id={id}
        type="button"
        $hasError={hasError}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={`${generatedId}-options`}
        onClick={() => setIsOpen((open) => !open)}
        onKeyDown={(event) => {
          if (event.key === "Escape") setIsOpen(false);
        }}
      >
        <S.SelectorValue>{selected?.label ?? placeholder}</S.SelectorValue>
        <S.Arrow $open={isOpen} />
      </S.SelectorButton>

      {isOpen && (
        <S.OptionsList id={`${generatedId}-options`} role="listbox" aria-label={ariaLabel}>
          {options.map((option) => (
            <S.Option
              key={option.value}
              type="button"
              role="option"
              aria-selected={option.value === value}
              disabled={option.disabled}
              $selected={option.value === value}
              onClick={() => chooseOption(option)}
            >
              {option.label}
            </S.Option>
          ))}
        </S.OptionsList>
      )}
    </S.SelectorRoot>
  );
};

export default CustomSelector;