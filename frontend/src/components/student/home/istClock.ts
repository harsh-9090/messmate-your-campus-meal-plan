import { useEffect, useState } from "react";
import type { Meal, MealWindow } from "@/lib/messmate/types";

const VALID_MEALS = new Set<Meal>(["Breakfast", "Lunch", "Dinner"]);

const kitchenTimeFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  hourCycle: "h23",
  hour: "2-digit",
  minute: "2-digit",
});

const kitchenDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const kitchenHeaderDateFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  weekday: "long",
  day: "numeric",
  month: "short",
});

export function minuteOfDay(time: string): number {
  if (!/^([01]?\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(time)) return NaN;
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

export function getISTMinuteOfDay(now = new Date()): number {
  return minuteOfDay(kitchenTimeFormatter.format(now));
}

export function getISTTodayISO(now = new Date()): string {
  return kitchenDateFormatter.format(now);
}

export function getISTDisplayDate(now = new Date()): string {
  return kitchenHeaderDateFormatter.format(now);
}

export function formatCountdown(minutesRemaining: number): string {
  const mins = Math.max(0, Math.round(minutesRemaining));
  if (mins === 0) return "less than a minute";
  if (mins < 60) return `${mins} min`;
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem === 0 ? `${hours} hr` : `${hours} hr ${rem} min`;
}

export interface ReliableMealSchedule {
  rows: MealWindow[];
  reliable: boolean;
  current: MealWindow | null;
  next: MealWindow | null;
  focusMeal: MealWindow | null;
  minutesUntilChange: number | null;
}

export function evaluateMealSchedule(
  windows: MealWindow[] | undefined,
  currentMinute: number | null,
  isOnline: boolean,
  failed: boolean,
): ReliableMealSchedule {
  const source = Array.isArray(windows) ? windows : [];
  const rows = source
    .filter(
      (w) =>
        w &&
        VALID_MEALS.has(w.meal) &&
        Number.isFinite(minuteOfDay(w.startTime)) &&
        Number.isFinite(minuteOfDay(w.endTime)) &&
        minuteOfDay(w.startTime) <= minuteOfDay(w.endTime),
    )
    .sort((a, b) => minuteOfDay(a.startTime) - minuteOfDay(b.startTime));

  const reliable =
    isOnline &&
    !failed &&
    rows.length > 0 &&
    rows.length === source.length &&
    new Set(rows.map((r) => r.meal)).size === rows.length &&
    rows.every((r, i) => i === 0 || minuteOfDay(r.startTime) > minuteOfDay(rows[i - 1].endTime)) &&
    currentMinute !== null &&
    Number.isFinite(currentMinute);

  if (!reliable || currentMinute === null) {
    return {
      rows,
      reliable: false,
      current: null,
      next: null,
      focusMeal: rows[0] ?? null,
      minutesUntilChange: null,
    };
  }

  const current =
    rows.find(
      (w) => currentMinute >= minuteOfDay(w.startTime) && currentMinute <= minuteOfDay(w.endTime),
    ) ?? null;
  const next = rows.find((w) => minuteOfDay(w.startTime) > currentMinute) ?? null;

  let minutesUntilChange: number | null = null;
  if (current) {
    minutesUntilChange = minuteOfDay(current.endTime) - currentMinute;
  } else if (next) {
    minutesUntilChange = minuteOfDay(next.startTime) - currentMinute;
  }

  return {
    rows,
    reliable: true,
    current,
    next,
    focusMeal: current ?? next ?? rows[rows.length - 1] ?? null,
    minutesUntilChange,
  };
}

/**
 * Ticks once per minute (aligned to the start of the next minute in IST)
 * while the browser is online and visible.
 */
export function useKitchenMinute(isOnline: boolean): number | null {
  const [minute, setMinute] = useState<number | null>(() =>
    typeof window !== "undefined" && isOnline ? getISTMinuteOfDay() : null,
  );

  useEffect(() => {
    if (!isOnline) {
      setMinute(null);
      return;
    }
    let timer: ReturnType<typeof setTimeout>;
    const update = () => {
      clearTimeout(timer);
      const now = new Date();
      setMinute(getISTMinuteOfDay(now));
      timer = setTimeout(update, 60_000 - (now.getTime() % 60_000));
    };
    update();
    document.addEventListener("visibilitychange", update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [isOnline]);

  return minute;
}
