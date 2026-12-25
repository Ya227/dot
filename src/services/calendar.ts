import { useEffect, useMemo, useState } from "react";

export const localDate = (date: Date) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");

export function useCalendar() {
  const [day, setDay] = useState(() => localDate(new Date()));
  useEffect(() => {
    let timer: number;
    function refresh() {
      const now = new Date();
      setDay(localDate(now));
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      window.clearTimeout(timer);
      timer = window.setTimeout(refresh, midnight.getTime() - now.getTime() + 50);
    }
    refresh();
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  return useMemo(() => {
    const today = new Date(day + "T12:00:00");
    const monday = new Date(today);
    monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    const year = today.getFullYear();
    const month = today.getMonth();
    return {
      today,
      monday,
      sunday,
      weekRange: { from: localDate(monday), to: localDate(sunday) },
      monthRange: {
        from: localDate(new Date(year, month, 1)),
        to: localDate(new Date(year, month + 1, 0)),
      },
    };
  }, [day]);
}
