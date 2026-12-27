import { ArrowRight, Clock3, Moon, Sun, Sunrise, UtensilsCrossed } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatTime12h } from "@/lib/messmate/dateHelpers";
import type { DashboardNotification, Meal, MealWindow, Menu } from "@/lib/messmate/types";
import { StudentCard, StudentEmptyState, StudentStatusPill } from "../StudentPrimitives";
import { evaluateMealSchedule, formatCountdown } from "./istClock";

const MEAL_ICONS: Record<Meal, typeof Sunrise> = {
  Breakfast: Sunrise,
  Lunch: Sun,
  Dinner: Moon,
};

interface WhatsCookingSectionProps {
  windows: MealWindow[];
  windowsLoading: boolean;
  windowsFailed: boolean;
  menus: Menu[];
  menusLoading: boolean;
  dietType?: "Veg" | "Non-Veg" | "Both";
  todayHolidays: DashboardNotification[];
  istMinute: number | null;
  isOnline: boolean;
  onViewMeals: () => void;
}

function isMealBlockedByHoliday(meal: Meal, holidays: DashboardNotification[]): boolean {
  return holidays.some((h) => {
    if (meal === "Breakfast") return Boolean(h.blockBreakfast);
    if (meal === "Lunch") return Boolean(h.blockLunch);
    return Boolean(h.blockDinner);
  });
}

export function WhatsCookingSection({
  windows,
  windowsLoading,
  windowsFailed,
  menus,
  menusLoading,
  dietType = "Veg",
  todayHolidays,
  istMinute,
  isOnline,
  onViewMeals,
}: WhatsCookingSectionProps) {
  const schedule = evaluateMealSchedule(windows, istMinute, isOnline, windowsFailed);
  const focus = schedule.focusMeal;
  const focusBlocked = focus ? isMealBlockedByHoliday(focus.meal, todayHolidays) : false;

  const mealsOrder: Meal[] =
    schedule.rows.length > 0 ? schedule.rows.map((r) => r.meal) : ["Breakfast", "Lunch", "Dinner"];

  const getDishesFor = (meal: Meal) =>
    menus.filter(
      (x) =>
        x.meal === meal &&
        (dietType === "Both"
          ? true
          : x.dietType === dietType || (!x.dietType && dietType === "Veg")),
    );

  const focusDishes = focus ? getDishesFor(focus.meal) : [];

  const statusText = (() => {
    if (!focus) return null;
    if (focusBlocked) return "Closed today";
    if (!schedule.reliable)
      return `${formatTime12h(focus.startTime)} – ${formatTime12h(focus.endTime)}`;
    if (schedule.current?.meal === focus.meal) {
      return schedule.minutesUntilChange !== null
        ? `Open now · closes in ${formatCountdown(schedule.minutesUntilChange)}`
        : "Open now";
    }
    if (schedule.next?.meal === focus.meal) {
      return schedule.minutesUntilChange !== null
        ? `Up next · opens in ${formatCountdown(schedule.minutesUntilChange)}`
        : "Up next today";
    }
    return "Service ended for today";
  })();

  return (
    <StudentCard className="overflow-hidden p-0">
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-4 pb-3 sm:px-5 sm:pt-5">
        <div>
          <h2 className="font-display text-xl font-bold text-foreground">What&apos;s cooking?</h2>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Clock3 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {schedule.reliable ? "Live timings · IST" : "Meal timings · India Standard Time"}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={onViewMeals}
          className="inline-flex min-h-[40px] items-center gap-1 rounded-full border border-border bg-background px-3 text-xs font-semibold text-foreground transition-colors hover:bg-secondary cursor-pointer"
        >
          <span>Full menu</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Authentic Food Photography Spotlight */}
      <div className="mx-4 overflow-hidden rounded-[18px] border border-border bg-secondary/40 sm:mx-5">
        <div className="grid grid-cols-1 sm:grid-cols-12">
          <div className="relative h-40 w-full overflow-hidden sm:col-span-5 sm:h-auto sm:min-h-[156px]">
            <picture>
              <source
                srcSet="/images/landing/hero-thali-480.webp 480w, /images/landing/hero-thali-768.webp 768w"
                sizes="(max-width: 639px) 100vw, 260px"
                type="image/webp"
              />
              <img
                src="/images/landing/hero-thali-480.webp"
                alt="Freshly plated Mom's Kitchen thali meal"
                className="h-full w-full object-cover object-center"
                loading="eager"
              />
            </picture>
          </div>

          <div className="flex flex-col justify-center gap-3 p-4 sm:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-display text-lg font-bold text-foreground">
                {focus ? focus.meal : "Daily thali"}
              </div>
              {focusBlocked ? (
                <StudentStatusPill tone="denied" label="Closed today" />
              ) : schedule.reliable && schedule.current?.meal === focus?.meal ? (
                <StudentStatusPill tone="butter" label="Open now" showIcon={false} />
              ) : schedule.reliable && schedule.next?.meal === focus?.meal ? (
                <StudentStatusPill tone="active" label="Up next" showIcon={false} />
              ) : (
                <StudentStatusPill tone="neutral" label={`${dietType} plan`} showIcon={false} />
              )}
            </div>

            {statusText && (
              <p className="text-xs font-semibold text-muted-foreground">{statusText}</p>
            )}

            {menusLoading || windowsLoading ? (
              <div className="space-y-2" aria-hidden="true">
                <div className="stu-skeleton h-5 w-3/4" />
                <div className="stu-skeleton h-5 w-1/2" />
              </div>
            ) : focusDishes.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {focusDishes.flatMap((m, mi) =>
                  m.items.slice(0, 6).map((item, idx) => (
                    <span
                      key={`${m.id}-${mi}-${idx}-${item}`}
                      className="rounded-full border border-border bg-card px-2.5 py-0.5 text-xs font-medium text-foreground"
                    >
                      {item}
                    </span>
                  )),
                )}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Menu items for {focus?.meal.toLowerCase() ?? "today"} haven&apos;t been posted yet.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Compact Daily Timings List */}
      <div className="space-y-2 p-4 sm:p-5">
        {windowsLoading && menusLoading ? (
          <div className="space-y-2" aria-hidden="true">
            <div className="stu-skeleton h-12 w-full" />
            <div className="stu-skeleton h-12 w-full" />
            <div className="stu-skeleton h-12 w-full" />
          </div>
        ) : menus.length === 0 && windows.length === 0 ? (
          <StudentEmptyState
            icon={UtensilsCrossed}
            title="No schedule posted yet"
            description="Meal timings and today's menu will show up here once configured."
            className="py-6"
          />
        ) : (
          mealsOrder.map((meal) => {
            const Icon = MEAL_ICONS[meal];
            const w = schedule.rows.find((x) => x.meal === meal);
            const mealDishes = getDishesFor(meal);
            const isCurrent = schedule.reliable && schedule.current?.meal === meal;
            const isNext = schedule.reliable && schedule.next?.meal === meal;
            const blocked = isMealBlockedByHoliday(meal, todayHolidays);
            const itemCount = mealDishes.reduce((acc, m) => acc + m.items.length, 0);

            return (
              <div
                key={meal}
                className={cn(
                  "rounded-2xl border px-3.5 py-3 transition-colors",
                  isCurrent
                    ? "border-primary/40 bg-secondary/45"
                    : "border-border bg-background/60",
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={cn(
                        "grid h-8 w-8 shrink-0 place-items-center rounded-full",
                        isCurrent
                          ? "bg-[#123D29] text-[#FAF8EF]"
                          : "bg-secondary text-[#123D29] dark:text-[#E4F2DF]",
                      )}
                      aria-hidden="true"
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-display text-sm font-bold text-foreground">
                          {meal}
                        </span>
                        {blocked && (
                          <StudentStatusPill tone="denied" label="Closed" showIcon={false} />
                        )}
                        {!blocked && isCurrent && (
                          <StudentStatusPill tone="butter" label="Now" showIcon={false} />
                        )}
                        {!blocked && isNext && (
                          <StudentStatusPill tone="active" label="Next" showIcon={false} />
                        )}
                      </div>
                      {itemCount > 0 ? (
                        <p className="truncate text-xs text-muted-foreground max-w-[16rem] sm:max-w-[26rem]">
                          {mealDishes
                            .flatMap((m) => m.items)
                            .slice(0, 4)
                            .join(" · ")}
                        </p>
                      ) : (
                        <p className="text-xs text-muted-foreground">Menu pending</p>
                      )}
                    </div>
                  </div>

                  {w && (
                    <div className="pl-[42px] text-xs font-semibold text-muted-foreground whitespace-nowrap sm:pl-0">
                      {formatTime12h(w.startTime)} – {formatTime12h(w.endTime)}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </StudentCard>
  );
}
