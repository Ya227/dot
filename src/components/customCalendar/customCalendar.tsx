import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import * as S from "./customCalendar.styles";

export interface CustomCalendarProps {
  id?: string;
  name?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  hasError?: boolean;
  min?: string;
  max?: string;
  ariaLabel?: string;
  theme?: S.CalendarTheme;
}

const parseDate = (value: string): Date | null => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
    ? date
    : null;
};

const toDateValue = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate(),
  ).padStart(2, "0")}`;

const formatDate = (value: string): string => {
  const date = parseDate(value);
  if (!date) return "";
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
};

const isBefore = (date: Date, value?: string): boolean => {
  const limit = value ? parseDate(value) : null;
  return limit
    ? date.getTime() < new Date(limit.getFullYear(), limit.getMonth(), limit.getDate()).getTime()
    : false;
};

const isAfter = (date: Date, value?: string): boolean => {
  const limit = value ? parseDate(value) : null;
  return limit
    ? date.getTime() > new Date(limit.getFullYear(), limit.getMonth(), limit.getDate()).getTime()
    : false;
};

export const CustomCalendar: React.FC<CustomCalendarProps> = ({
  id,
  name,
  value,
  onChange,
  placeholder = "Выберите дату",
  disabled = false,
  hasError = false,
  min,
  max,
  ariaLabel,
  theme = "purple",
}) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [popupPosition, setPopupPosition] = useState({ top: 0, left: 0 });
  const selectedDate = parseDate(value);
  const [visibleMonth, setVisibleMonth] = useState(() => selectedDate ?? new Date());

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

  useLayoutEffect(() => {
    if (!isOpen) return;

    const updatePosition = () => {
      const trigger = rootRef.current?.getBoundingClientRect();
      const popup = popupRef.current;
      if (!trigger || !popup) return;

      const viewportPadding = 8;
      const popupWidth = popup.offsetWidth;
      const popupHeight = popup.offsetHeight;
      const preferredLeft = trigger.left;
      const left = Math.max(
        viewportPadding,
        Math.min(preferredLeft, window.innerWidth - popupWidth - viewportPadding),
      );

      const bottomPosition = trigger.bottom + 8;
      const top =
        bottomPosition + popupHeight <= window.innerHeight - viewportPadding
          ? bottomPosition
          : Math.max(viewportPadding, trigger.top - popupHeight - 8);

      setPopupPosition({ top, left });
    };

    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [isOpen, visibleMonth]);

  useEffect(() => {
    if (selectedDate) {
      setVisibleMonth(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1));
    }
  }, [value]);

  const days = useMemo(() => {
    const year = visibleMonth.getFullYear();
    const month = visibleMonth.getMonth();
    const first = new Date(year, month, 1);
    const mondayOffset = (first.getDay() + 6) % 7;
    const start = new Date(year, month, 1 - mondayOffset);
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      return date;
    });
  }, [visibleMonth]);

  const todayValue = toDateValue(new Date());
  const monthNames = [
    "январь",
    "февраль",
    "март",
    "апрель",
    "май",
    "июнь",
    "июль",
    "август",
    "сентябрь",
    "октябрь",
    "ноябрь",
    "декабрь",
  ];
  const monthLabel = `${monthNames[visibleMonth.getMonth()]} ${visibleMonth.getFullYear()} г.`;

  const moveMonth = (offset: number) => {
    setVisibleMonth((current) => new Date(current.getFullYear(), current.getMonth() + offset, 1));
  };

  return (
    <S.CalendarRoot ref={rootRef}>
      {name && <input type="hidden" name={name} value={value} />}
      <S.CalendarButton
        id={id}
        type="button"
        $theme={theme}
        $hasError={hasError}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        onKeyDown={(event) => {
          if (event.key === "Escape") setIsOpen(false);
        }}
      >
        <S.CalendarValue>{formatDate(value) || placeholder}</S.CalendarValue>
        <S.CalendarIcon />
      </S.CalendarButton>

      {isOpen && (
        <S.CalendarPopup
          ref={popupRef}
          role="dialog"
          aria-label={ariaLabel || "Календарь"}
          style={{ top: popupPosition.top, left: popupPosition.left }}
        >
          <S.CalendarHeader>
            <S.CalendarNavButton
              type="button"
              aria-label="Предыдущий месяц"
              onClick={() => moveMonth(-1)}
            >
              ‹
            </S.CalendarNavButton>
            <S.CalendarMonth>{monthLabel}</S.CalendarMonth>
            <S.CalendarNavButton
              type="button"
              aria-label="Следующий месяц"
              onClick={() => moveMonth(1)}
            >
              ›
            </S.CalendarNavButton>
          </S.CalendarHeader>

          <S.WeekLabels aria-hidden="true">
            {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((label) => (
              <S.WeekLabel key={label}>{label}</S.WeekLabel>
            ))}
          </S.WeekLabels>

          <S.DaysGrid>
            {days.map((date) => {
              const dateValue = toDateValue(date);
              const disabledDate = isBefore(date, min) || isAfter(date, max);
              return (
                <S.DayButton
                  key={dateValue}
                  type="button"
                  $outside={date.getMonth() !== visibleMonth.getMonth()}
                  $selected={dateValue === value}
                  $today={dateValue === todayValue}
                  disabled={disabledDate}
                  aria-label={formatDate(dateValue)}
                  aria-pressed={dateValue === value}
                  onClick={() => {
                    onChange(dateValue);
                    setIsOpen(false);
                  }}
                >
                  {date.getDate()}
                </S.DayButton>
              );
            })}
          </S.DaysGrid>
        </S.CalendarPopup>
      )}
    </S.CalendarRoot>
  );
};

export default CustomCalendar;
