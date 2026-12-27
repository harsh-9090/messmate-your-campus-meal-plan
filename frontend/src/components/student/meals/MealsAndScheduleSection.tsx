import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CalendarOff,
  Loader2,
  Lock,
  Moon,
  Sun,
  Sunrise,
  UtensilsCrossed,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { menusApi, skipsApi } from "@/lib/messmate/api";
import { addDaysISO, formatDate, formatTime12h, todayISO } from "@/lib/messmate/dateHelpers";
import { MEALS } from "@/lib/messmate/constants";
import type {
  DashboardNotification,
  Meal,
  MealSkip,
  MealWindow,
  Subscription,
} from "@/lib/messmate/types";
import { StudentCard, StudentEmptyState, StudentStatusPill } from "../StudentPrimitives";

const MEAL_ICONS: Record<Meal, typeof Sunrise> = {
  Breakfast: Sunrise,
  Lunch: Sun,
  Dinner: Moon,
};

interface SkipGroup {
  startDate: string;
  endDate: string;
  dates: string[];
  mealsByDate: Record<string, Meal[]>;
  isMultiDayBlock: boolean;
}

/**
 * Groups consecutive fully-skipped dates so multi-day vacations call
 * `setVacation(start, end, true)` (satisfying backend `end > start`)
 * while isolated single days cancel via per-meal `toggleSkip`.
 */
function groupUpcomingSkips(skips: MealSkip[], todayStr: string): SkipGroup[] {
  const mealsByDate: Record<string, Meal[]> = {};
  for (const s of skips) {
    if (s.date <= todayStr) continue;
    if (!mealsByDate[s.date]) mealsByDate[s.date] = [];
    if (!mealsByDate[s.date].includes(s.meal)) {
      mealsByDate[s.date].push(s.meal);
    }
  }
  const sortedDates = Object.keys(mealsByDate).sort();
  if (sortedDates.length === 0) return [];

  const groups: SkipGroup[] = [];
  let current: string[] = [sortedDates[0]];

  for (let i = 1; i < sortedDates.length; i++) {
    const prev = sortedDates[i - 1];
    const curr = sortedDates[i];
    if (addDaysISO(prev, 1) === curr) {
      current.push(curr);
    } else {
      groups.push({
        startDate: current[0],
        endDate: current[current.length - 1],
        dates: current,
        mealsByDate,
        isMultiDayBlock: current.length >= 2,
      });
      current = [curr];
    }
  }
  groups.push({
    startDate: current[0],
    endDate: current[current.length - 1],
    dates: current,
    mealsByDate,
    isMultiDayBlock: current.length >= 2,
  });

  return groups;
}

function getIsMealLocked(dateStr: string, meal: Meal, windows: MealWindow[]): boolean {
  const w = windows.find((x) => x.meal === meal);
  const startTimeStr =
    w?.startTime || (meal === "Breakfast" ? "07:00" : meal === "Lunch" ? "12:00" : "19:00");
  const mealStart = new Date(`${dateStr}T${startTimeStr}:00+05:30`);
  return mealStart.getTime() - Date.now() < 12 * 60 * 60 * 1000;
}

function getShortDayLabel(dateStr: string, todayStr: string): { top: string; num: string } {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  if (dateStr === todayStr) return { top: "Today", num: String(d) };
  if (dateStr === addDaysISO(todayStr, 1)) return { top: "Tmrw", num: String(d) };
  return {
    top: dt.toLocaleDateString("en-IN", { weekday: "short" }),
    num: String(d),
  };
}

interface MealsAndScheduleSectionProps {
  sub: Subscription;
  windows: MealWindow[];
  holidays: DashboardNotification[];
  skips: MealSkip[];
  skipsLoading: boolean;
  skipsError: boolean;
  onRetrySkips: () => void;
  activeMeal: Meal | null;
}

export function MealsAndScheduleSection({
  sub,
  windows,
  holidays,
  skips,
  skipsLoading,
  skipsError,
  onRetrySkips,
  activeMeal,
}: MealsAndScheduleSectionProps) {
  const qc = useQueryClient();
  const todayStr = todayISO();
  const tomorrowStr = addDaysISO(todayStr, 1);
  const weekEndStr = addDaysISO(todayStr, 6);
  const planEndStr = sub.endDate ? sub.endDate.split("T")[0] : undefined;

  const [selectedDay, setSelectedDay] = useState(todayStr);
  const [panelTab, setPanelTab] = useState<"menu" | "vacation">("menu");
  const [vacationStart, setVacationStart] = useState("");
  const [vacationEnd, setVacationEnd] = useState("");
  const [cancellingKey, setCancellingKey] = useState<string | null>(null);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);

  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDaysISO(todayStr, i)),
    [todayStr],
  );

  const weekMenusQ = useQuery({
    queryKey: ["menus", "week", todayStr, weekEndStr],
    queryFn: () => menusApi.list({ startDate: todayStr, endDate: weekEndStr }),
    staleTime: 1000 * 60 * 10,
  });

  const invalidateMealCaches = () => {
    qc.invalidateQueries({ queryKey: ["my-skips"] });
    qc.invalidateQueries({ queryKey: ["my-logs"] });
    qc.invalidateQueries({ queryKey: ["qr-token-daily"] });
    qc.invalidateQueries({ queryKey: ["member"] });
  };

  const toggleSkipM = useMutation({
    mutationFn: (args: { date: string; meal: Meal; skip: boolean }) =>
      skipsApi.toggleSkip(args.date, args.meal, args.skip),
    onSuccess: (data) => {
      toast.success(
        data.skipped
          ? `Paused ${data.meal} on ${formatDate(data.date)}`
          : `Resumed ${data.meal} on ${formatDate(data.date)}`,
      );
      invalidateMealCaches();
    },
    onError: (err: unknown) => {
      toast.error(err instanceof Error ? err.message : "Could not update meal status.");
    },
    onSettled: () => setTogglingKey(null),
  });

  const setVacationM = useMutation({
    mutationFn: (args: { startDate: string; endDate: string; cancel: boolean }) =>
      skipsApi.setVacation(args.startDate, args.endDate, args.cancel),
    onSuccess: (data) => {
      toast.success(data.message);
      invalidateMealCaches();
      setVacationStart("");
      setVacationEnd("");
    },
    onError: (err: unknown) => {
      toast.error(err instanceof Error ? err.message : "Failed to update vacation.");
    },
    onSettled: () => setCancellingKey(null),
  });

  const handleCancelGroup = async (group: SkipGroup) => {
    setCancellingKey(group.startDate);
    if (group.isMultiDayBlock) {
      setVacationM.mutate({ startDate: group.startDate, endDate: group.endDate, cancel: true });
      return;
    }
    // Single isolated day: cancel each meal via toggleSkip (avoids backend `end <= start` 400 error!)
    const dateStr = group.startDate;
    const mealsForDay = group.mealsByDate[dateStr] ?? [];
    try {
      for (const meal of mealsForDay) {
        await skipsApi.toggleSkip(dateStr, meal, false);
      }
      toast.success(`Resumed meals on ${formatDate(dateStr)}`);
      invalidateMealCaches();
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "Couldn't cancel — meals within 12 hours are locked.",
      );
    } finally {
      setCancellingKey(null);
    }
  };

  const dietType = sub.dietType || "Veg";
  const dayMenus = (weekMenusQ.data ?? []).filter((m) => m.date === selectedDay);
  const dayHolidays = holidays.filter((h) => h.type === "holiday" && h.holidayDate === selectedDay);
  const skipGroups = useMemo(() => groupUpcomingSkips(skips, todayStr), [skips, todayStr]);

  const vacationDayCount = useMemo(() => {
    if (!vacationStart || !vacationEnd || vacationEnd <= vacationStart) return 0;
    const start = new Date(`${vacationStart}T12:00:00Z`);
    const end = new Date(`${vacationEnd}T12:00:00Z`);
    return Math.floor((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)) + 1;
  }, [vacationStart, vacationEnd]);

  return (
    <div className="space-y-4">
      {/* Mobile-friendly Segmented Switcher */}
      <div
        role="tablist"
        aria-label="Meals sections"
        className="inline-flex w-full max-w-sm rounded-full border border-border bg-secondary/60 p-1"
      >
        {(
          [
            { id: "menu" as const, label: "Weekly menu" },
            { id: "vacation" as const, label: "Vacation mode" },
          ] as const
        ).map((tab) => {
          const active = panelTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setPanelTab(tab.id)}
              className={cn(
                "min-h-[42px] flex-1 cursor-pointer rounded-full px-4 text-xs font-semibold transition-colors",
                active
                  ? "bg-[#123D29] text-white dark:bg-[#E4F2DF] dark:text-[#123D29]"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {panelTab === "menu" && (
        <div className="space-y-4">
          {/* 7-Day Horizontal Date Strip */}
          <div
            className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]"
            role="tablist"
            aria-label="Select day"
          >
            {weekDays.map((day) => {
              const { top, num } = getShortDayLabel(day, todayStr);
              const selected = selectedDay === day;
              const hasSkip = skips.some((s) => s.date === day);
              return (
                <button
                  key={day}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setSelectedDay(day)}
                  className={cn(
                    "relative flex min-h-[60px] min-w-[58px] shrink-0 cursor-pointer flex-col items-center justify-center rounded-2xl border px-2.5 py-2 transition-colors",
                    selected
                      ? "border-[#123D29] bg-[#123D29] text-[#FAF8EF] dark:border-[#F5DF83]"
                      : "border-border bg-card text-foreground hover:bg-secondary/60",
                  )}
                >
                  <span
                    className={cn(
                      "text-[10px] font-semibold uppercase tracking-wide",
                      selected ? "text-[#D3E2D6]" : "text-muted-foreground",
                    )}
                  >
                    {top}
                  </span>
                  <span className="mt-0.5 font-display text-base font-bold leading-none">
                    {num}
                  </span>
                  {hasSkip && (
                    <span
                      className={cn(
                        "mt-1 h-1.5 w-1.5 rounded-full",
                        selected ? "bg-[#F5DF83]" : "bg-[#895600] dark:bg-[#F5DF83]",
                      )}
                      aria-label="Has paused meals"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Menu Error */}
          {weekMenusQ.isError && (
            <StudentCard className="flex flex-wrap items-center justify-between gap-3 p-4 text-xs">
              <div className="flex items-center gap-2 text-destructive">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Couldn&apos;t load the menu for this week.</span>
              </div>
              <button
                type="button"
                onClick={() => weekMenusQ.refetch()}
                className="stu-btn stu-btn-secondary min-h-[38px] px-3.5 text-xs"
              >
                Retry
              </button>
            </StudentCard>
          )}

          {/* Selected Day Meals */}
          <StudentCard className="space-y-3 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold text-foreground">
                  {selectedDay === todayStr ? "Today's menu" : formatDate(selectedDay)}
                </h2>
                <p className="text-xs text-muted-foreground">
                  Toggle upcoming meals off at least 12 hours before service starts.
                </p>
              </div>
              <StudentStatusPill tone="neutral" label={`${dietType} plan`} showIcon={false} />
            </div>

            {weekMenusQ.isLoading ? (
              <div className="space-y-2.5" aria-hidden="true">
                <div className="stu-skeleton h-20 w-full" />
                <div className="stu-skeleton h-20 w-full" />
                <div className="stu-skeleton h-20 w-full" />
              </div>
            ) : (
              <div className="space-y-3">
                {MEALS.map((mealType) => {
                  const Icon = MEAL_ICONS[mealType];
                  const mealMenus = dayMenus.filter(
                    (x) =>
                      x.meal === mealType &&
                      (dietType === "Both"
                        ? true
                        : x.dietType === dietType || (!x.dietType && dietType === "Veg")),
                  );
                  const w = windows.find((x) => x.meal === mealType);
                  const inPlan = sub.meals.includes(mealType);
                  const isSkipped = skips.some(
                    (s) => s.date === selectedDay && s.meal === mealType,
                  );
                  const isLocked = getIsMealLocked(selectedDay, mealType, windows);
                  const isBlocked = dayHolidays.some((h) =>
                    mealType === "Breakfast"
                      ? h.blockBreakfast
                      : mealType === "Lunch"
                        ? h.blockLunch
                        : h.blockDinner,
                  );
                  const isLive = selectedDay === todayStr && activeMeal === mealType;
                  const toggleKey = `${selectedDay}:${mealType}`;
                  const isBusy = togglingKey === toggleKey;

                  return (
                    <div
                      key={mealType}
                      className={cn(
                        "rounded-2xl border p-4 space-y-2.5 transition-colors",
                        isLive && !isBlocked && !isSkipped
                          ? "border-primary/45 bg-secondary/45"
                          : "border-border bg-background/60",
                      )}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={cn(
                              "grid h-9 w-9 shrink-0 place-items-center rounded-xl",
                              isLive
                                ? "bg-[#123D29] text-[#FAF8EF]"
                                : "bg-secondary text-[#123D29] dark:text-[#E4F2DF]",
                            )}
                            aria-hidden="true"
                          >
                            <Icon className="h-4.5 w-4.5" />
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-display text-sm font-bold text-foreground">
                                {mealType}
                              </span>
                              {isBlocked && <StudentStatusPill tone="denied" label="Closed" />}
                              {!isBlocked && isLive && !isSkipped && (
                                <StudentStatusPill
                                  tone="butter"
                                  label="Live now"
                                  showIcon={false}
                                />
                              )}
                              {!isBlocked && isSkipped && (
                                <StudentStatusPill tone="paused" label="Paused" showIcon={false} />
                              )}
                            </div>
                            {w && (
                              <div className="text-xs text-muted-foreground">
                                {formatTime12h(w.startTime)} – {formatTime12h(w.endTime)}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Real single-meal skip control (POST /skips/toggle) */}
                        {inPlan && !isBlocked && (
                          <div className="shrink-0">
                            {isLocked ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                                <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
                                <span>{isSkipped ? "Skipped" : "Locked"}</span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setTogglingKey(toggleKey);
                                  toggleSkipM.mutate({
                                    date: selectedDay,
                                    meal: mealType,
                                    skip: !isSkipped,
                                  });
                                }}
                                className={cn(
                                  "inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors",
                                  isSkipped
                                    ? "border-[#123D29] bg-[#123D29] text-white"
                                    : "border-border bg-card text-foreground hover:bg-secondary",
                                )}
                              >
                                {isBusy && (
                                  <Loader2
                                    className="h-3.5 w-3.5 animate-spin"
                                    aria-hidden="true"
                                  />
                                )}
                                <span>{isSkipped ? "Resume meal" : "Skip meal"}</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {mealMenus.length > 0 ? (
                        mealMenus.map((m, i) => (
                          <div
                            key={`${m.id}-${i}`}
                            className={cn("space-y-1.5", i > 0 && "border-t border-border pt-2.5")}
                          >
                            {dietType === "Both" && m.dietType && (
                              <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                                {m.dietType}
                              </div>
                            )}
                            <div className="flex flex-wrap gap-1.5">
                              {m.items.map((item, idx) => (
                                <span
                                  key={`${m.id}-${idx}-${item}`}
                                  className="rounded-full border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground"
                                >
                                  {item}
                                </span>
                              ))}
                            </div>
                            {m.notes && (
                              <p className="border-l-2 border-primary/40 pl-2 text-xs text-muted-foreground">
                                {m.notes}
                              </p>
                            )}
                          </div>
                        ))
                      ) : (
                        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <UtensilsCrossed className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>Menu dropping soon for this meal.</span>
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </StudentCard>
        </div>
      )}

      {panelTab === "vacation" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
          {/* Vacation Form */}
          <div className="lg:col-span-6">
            <StudentCard className="space-y-4 p-5">
              <div className="flex items-start justify-between gap-2 border-b border-border pb-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-foreground">
                    Plan a vacation pause
                  </h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Let the kitchen know when you&apos;re away to prevent food waste.
                  </p>
                </div>
                <StudentStatusPill tone="neutral" label="Min 2 days" showIcon={false} />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label
                    htmlFor="vac-start"
                    className="text-xs font-bold uppercase tracking-wider text-muted-foreground"
                  >
                    Start date
                  </Label>
                  <Input
                    id="vac-start"
                    type="date"
                    min={tomorrowStr}
                    max={planEndStr}
                    value={vacationStart}
                    onChange={(e) => setVacationStart(e.target.value)}
                    className="min-h-[44px] rounded-xl"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label
                    htmlFor="vac-end"
                    className="text-xs font-bold uppercase tracking-wider text-muted-foreground"
                  >
                    End date
                  </Label>
                  <Input
                    id="vac-end"
                    type="date"
                    min={vacationStart || tomorrowStr}
                    max={planEndStr}
                    value={vacationEnd}
                    onChange={(e) => setVacationEnd(e.target.value)}
                    className="min-h-[44px] rounded-xl"
                  />
                </div>
              </div>

              {vacationDayCount >= 2 && (
                <div className="rounded-2xl border border-border bg-secondary/45 px-3.5 py-2.5 text-xs font-semibold text-foreground">
                  {vacationDayCount} days paused · {vacationDayCount * sub.meals.length} planned
                  meals
                </div>
              )}

              <p className="text-xs leading-relaxed text-muted-foreground">
                Vacations must start tomorrow or later and end on or before{" "}
                <strong className="font-semibold text-foreground">
                  {planEndStr ? formatDate(planEndStr) : "your plan expiry"}
                </strong>
                . Any eligible credit adjustments are confirmed by the mess office.
              </p>

              <button
                type="button"
                className="stu-btn stu-btn-primary w-full"
                disabled={!vacationStart || !vacationEnd || setVacationM.isPending}
                onClick={() => {
                  if (vacationEnd <= vacationStart) {
                    toast.error("Vacation must be at least 2 days long.");
                    return;
                  }
                  if (vacationStart <= todayStr) {
                    toast.error("Vacations can only be planned starting from tomorrow.");
                    return;
                  }
                  setVacationM.mutate({
                    startDate: vacationStart,
                    endDate: vacationEnd,
                    cancel: false,
                  });
                }}
              >
                {setVacationM.isPending && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                <span>Confirm vacation</span>
              </button>
            </StudentCard>
          </div>

          {/* Upcoming Paused Days (Fixed contiguous-block & single-day cancellation!) */}
          <div className="lg:col-span-6">
            <StudentCard className="space-y-3 p-5">
              <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
                <h2 className="font-display text-lg font-bold text-foreground">
                  Upcoming paused days
                </h2>
                <StudentStatusPill
                  tone="neutral"
                  label={`${skipGroups.reduce((acc, g) => acc + g.dates.length, 0)} days`}
                  showIcon={false}
                />
              </div>

              {skipsLoading ? (
                <div className="space-y-2" aria-hidden="true">
                  <div className="stu-skeleton h-14 w-full" />
                  <div className="stu-skeleton h-14 w-full" />
                </div>
              ) : skipsError ? (
                <div className="flex flex-col items-center gap-2 py-6 text-center text-xs text-destructive">
                  <AlertCircle className="h-5 w-5" aria-hidden="true" />
                  <span>Couldn&apos;t load your paused days.</span>
                  <button
                    type="button"
                    onClick={onRetrySkips}
                    className="stu-btn stu-btn-secondary min-h-[38px] px-4 text-xs"
                  >
                    Retry
                  </button>
                </div>
              ) : skipGroups.length === 0 ? (
                <StudentEmptyState
                  icon={CalendarOff}
                  title="No pauses scheduled"
                  description="Your upcoming meal schedule is active. Plan a vacation or skip single meals from the Weekly menu tab."
                  className="py-6"
                />
              ) : (
                <div className="space-y-2.5">
                  {skipGroups.map((group) => {
                    const isBusy = cancellingKey === group.startDate;
                    const singleMeals = group.mealsByDate[group.startDate] ?? [];
                    const subtitle = group.isMultiDayBlock
                      ? `${group.dates.length} consecutive days paused`
                      : singleMeals.length === sub.meals.length
                        ? "All plan meals paused"
                        : `Paused: ${singleMeals.join(", ")}`;

                    return (
                      <div
                        key={`${group.startDate}-${group.endDate}`}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-background/60 p-3.5"
                      >
                        <div className="min-w-0">
                          <div className="font-display text-sm font-bold text-foreground">
                            {group.isMultiDayBlock
                              ? `${formatDate(group.startDate)} – ${formatDate(group.endDate)}`
                              : formatDate(group.startDate)}
                          </div>
                          <div className="text-xs text-muted-foreground">{subtitle}</div>
                        </div>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleCancelGroup(group)}
                          className="stu-btn stu-btn-secondary min-h-[40px] shrink-0 px-3.5 text-xs text-destructive hover:text-destructive"
                        >
                          {isBusy && (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          )}
                          <span>Cancel</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </StudentCard>
          </div>
        </div>
      )}
    </div>
  );
}
