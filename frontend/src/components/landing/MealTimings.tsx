import { useEffect, useState } from "react";
import { Sunrise, Sun, Moon, Clock3 } from "lucide-react";
import type { MealWindow } from "@/lib/messmate/types";
import { formatTime12h } from "@/lib/messmate/dateHelpers";
import { SectionContainer, SectionHeading } from "./primitives";

const icons = { Breakfast: Sunrise, Lunch: Sun, Dinner: Moon };
const kitchenClock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  hourCycle: "h23",
  hour: "2-digit",
  minute: "2-digit",
});

function minuteOfDay(time: string) {
  if (!/^([01]?\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(time)) return NaN;
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

type Props = {
  windows?: MealWindow[];
  loading: boolean;
  failed: boolean;
  fresh: boolean;
  retry: () => void;
};

export function MealTimings({ windows, loading, failed, fresh, retry }: Props) {
  const [minute, setMinute] = useState<number | null>(null);
  const source = Array.isArray(windows) ? windows : [];
  const rows = source
    .filter(
      (w) =>
        w && Object.hasOwn(icons, w.meal) && minuteOfDay(w.startTime) <= minuteOfDay(w.endTime),
    )
    .sort((a, b) => minuteOfDay(a.startTime) - minuteOfDay(b.startTime));
  const reliable =
    rows.length > 0 &&
    rows.length === source.length &&
    fresh &&
    !failed &&
    new Set(rows.map((row) => row.meal)).size === rows.length &&
    rows.every(
      (row, i) => i === 0 || minuteOfDay(row.startTime) > minuteOfDay(rows[i - 1].endTime),
    );

  useEffect(() => {
    if (!reliable) return;
    let timer: ReturnType<typeof setTimeout>;
    const update = () => {
      clearTimeout(timer);
      const now = new Date();
      setMinute(navigator.onLine ? minuteOfDay(kitchenClock.format(now)) : null);
      timer = setTimeout(update, 60_000 - (now.getTime() % 60_000));
    };
    update();
    document.addEventListener("visibilitychange", update);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, [reliable]);

  const next =
    reliable && minute !== null ? rows.find((w) => minuteOfDay(w.startTime) > minute) : undefined;
  const unavailable =
    failed || (!loading && (!Array.isArray(windows) || (source.length > 0 && !rows.length)));
  return (
    <section id="menu" className="mk-section mk-schedule" aria-labelledby="meal-heading">
      <SectionContainer className="mk-schedule-inner">
        <div className="mk-section-intro">
          <SectionHeading id="meal-heading">What's cooking?</SectionHeading>
          <p>
            <Clock3 size={16} aria-hidden="true" /> Meal timings · India Standard Time
          </p>
        </div>
        <div className="mk-schedule-list">
          {rows.length > 0 ? (
            <>
              {(failed || !fresh) && (
                <p className="mk-schedule-note">
                  Showing previously loaded timings.{" "}
                  <button type="button" onClick={retry}>
                    Refresh
                  </button>
                </p>
              )}
              <ul className="mk-meals">
                {rows.map((w, i) => {
                  const Icon = icons[w.meal];
                  const active =
                    reliable &&
                    minute !== null &&
                    minute >= minuteOfDay(w.startTime) &&
                    minute <= minuteOfDay(w.endTime);
                  return (
                    <li className="mk-meal" data-current={active} key={w.meal + i}>
                      <Icon aria-hidden="true" size={25} strokeWidth={1.5} />
                      <div className="mk-meal-name">
                        <h3>{w.meal}</h3>
                        {active ? (
                          <span>Scheduled now</span>
                        ) : next === w ? (
                          <span>Up next today</span>
                        ) : null}
                      </div>
                      <p>
                        <time dateTime={w.startTime}>{formatTime12h(w.startTime)}</time>
                        <span aria-label="to"> – </span>
                        <time dateTime={w.endTime}>{formatTime12h(w.endTime)}</time>
                      </p>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <div className="mk-timings-empty">
              <p role="status">
                {unavailable
                  ? "Meal timings are unavailable."
                  : loading
                    ? "Loading meal timings…"
                    : "Meal timings haven’t been listed."}
              </p>
              {unavailable && (
                <button type="button" onClick={retry}>
                  Try again
                </button>
              )}
            </div>
          )}
        </div>
      </SectionContainer>
    </section>
  );
}
