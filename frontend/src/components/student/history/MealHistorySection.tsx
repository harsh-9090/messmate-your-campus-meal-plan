import { Suspense, lazy, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  History,
  Moon,
  Sun,
  Sunrise,
  X,
  XCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { scanApi, usageApi } from "@/lib/messmate/api";
import { addDaysISO, formatDate, formatTimestamp, todayISO } from "@/lib/messmate/dateHelpers";
import type { Meal, ScanLog } from "@/lib/messmate/types";
import { StudentCard, StudentEmptyState, StudentStatusPill } from "../StudentPrimitives";

const WrappedStatsDialog = lazy(() =>
  import("@/components/messmate/MemberExtras").then((m) => ({
    default: m.WrappedStatsDialog,
  })),
);

const MEAL_ICONS: Record<Meal, typeof Sunrise> = {
  Breakfast: Sunrise,
  Lunch: Sun,
  Dinner: Moon,
};

function formatDateHeading(iso: string, todayStr: string): string {
  if (iso === todayStr) return "Today";
  if (iso === addDaysISO(todayStr, -1)) return "Yesterday";
  return formatDate(iso);
}

interface MealHistorySectionProps {
  memberId: string;
  wrappedData: unknown;
}

export function MealHistorySection({ memberId, wrappedData }: MealHistorySectionProps) {
  const todayStr = todayISO();
  const fromStr = addDaysISO(todayStr, -29);

  const [statusFilter, setStatusFilter] = useState<"all" | "allowed" | "denied">("all");
  const [dateFilter, setDateFilter] = useState("");

  const logsQ = useQuery({
    queryKey: ["my-logs-history", memberId, dateFilter],
    queryFn: () =>
      scanApi.logs({
        limit: 50,
        ...(dateFilter ? { date: dateFilter } : {}),
      }),
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });

  const usageQ = useQuery({
    queryKey: ["my-usage-30d", memberId, fromStr, todayStr],
    queryFn: () => usageApi.forMember(memberId, { from: fromStr, to: todayStr }),
    staleTime: 1000 * 60 * 5,
  });

  const filteredLogs = useMemo(() => {
    const raw = logsQ.data ?? [];
    if (statusFilter === "all") return raw;
    return raw.filter((l) => l.status === statusFilter);
  }, [logsQ.data, statusFilter]);

  const groupedLogs = useMemo(() => {
    const map: Record<string, ScanLog[]> = {};
    for (const log of filteredLogs) {
      if (!map[log.date]) map[log.date] = [];
      map[log.date].push(log);
    }
    return Object.entries(map).sort(([a], [b]) => b.localeCompare(a));
  }, [filteredLogs]);

  const usageDays = useMemo(() => usageQ.data ?? [], [usageQ.data]);
  const totalMeals30d = useMemo(
    () =>
      usageDays.reduce(
        (sum, day) =>
          sum +
          (day.usedMeals.Breakfast ? 1 : 0) +
          (day.usedMeals.Lunch ? 1 : 0) +
          (day.usedMeals.Dinner ? 1 : 0),
        0,
      ),
    [usageDays],
  );

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
      {/* Left: Chronological Check-in Timeline */}
      <div className="space-y-4 lg:col-span-8">
        {/* Filters */}
        <StudentCard className="space-y-3 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div
              role="tablist"
              aria-label="Filter check-in status"
              className="inline-flex w-full rounded-full border border-border bg-secondary/60 p-1 sm:w-auto"
            >
              {(
                [
                  { id: "all" as const, label: "All" },
                  { id: "allowed" as const, label: "Allowed" },
                  { id: "denied" as const, label: "Denied" },
                ] as const
              ).map((opt) => {
                const active = statusFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setStatusFilter(opt.id)}
                    className={cn(
                      "min-h-[44px] flex-1 cursor-pointer rounded-full px-3.5 text-xs font-semibold transition-colors sm:flex-none",
                      active
                        ? "bg-[#123D29] text-white dark:bg-[#E4F2DF] dark:text-[#123D29]"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="hist-date" className="sr-only">
                Filter by date
              </label>
              <Input
                id="hist-date"
                type="date"
                max={todayStr}
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="min-h-[42px] rounded-full px-3.5 text-xs sm:w-auto"
              />
              {dateFilter && (
                <button
                  type="button"
                  onClick={() => setDateFilter("")}
                  aria-label="Clear date filter"
                  className="stu-icon-btn h-10 w-10 border border-border bg-card"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </StudentCard>

        {/* Timeline */}
        <StudentCard className="space-y-4 p-4 sm:p-5">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <History className="h-4.5 w-4.5 text-muted-foreground" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold text-foreground">Check-in timeline</h2>
            </div>
            <StudentStatusPill
              tone="neutral"
              label={`${filteredLogs.length} record${filteredLogs.length === 1 ? "" : "s"}`}
              showIcon={false}
            />
          </div>

          {logsQ.isLoading ? (
            <div className="space-y-2.5" aria-hidden="true">
              <div className="stu-skeleton h-14 w-full" />
              <div className="stu-skeleton h-14 w-full" />
              <div className="stu-skeleton h-14 w-full" />
            </div>
          ) : logsQ.isError ? (
            <div className="flex flex-col items-center gap-2 py-8 text-center text-xs text-destructive">
              <AlertCircle className="h-5 w-5" aria-hidden="true" />
              <span>Couldn&apos;t load your check-in history.</span>
              <button
                type="button"
                onClick={() => logsQ.refetch()}
                className="stu-btn stu-btn-secondary min-h-[40px] px-4 text-xs"
              >
                Retry
              </button>
            </div>
          ) : groupedLogs.length === 0 ? (
            <StudentEmptyState
              icon={History}
              title={
                dateFilter || statusFilter !== "all" ? "No matching check-ins" : "No check-ins yet"
              }
              description={
                dateFilter || statusFilter !== "all"
                  ? "Try clearing your filters to view more history."
                  : "Once you scan your QR pass at the counter, your check-ins will appear here."
              }
              action={
                (dateFilter || statusFilter !== "all") && (
                  <button
                    type="button"
                    onClick={() => {
                      setDateFilter("");
                      setStatusFilter("all");
                    }}
                    className="stu-btn stu-btn-secondary min-h-[40px] px-4 text-xs"
                  >
                    Clear filters
                  </button>
                )
              }
            />
          ) : (
            <div className="space-y-5">
              {groupedLogs.map(([dateStr, items]) => (
                <section key={dateStr} className="space-y-2">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    {formatDateHeading(dateStr, todayStr)}
                  </h3>
                  <ol className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-background/60">
                    {items.map((log) => {
                      const allowed = log.status === "allowed";
                      const MealIcon = MEAL_ICONS[log.meal];
                      return (
                        <li
                          key={log.id}
                          className="flex items-center justify-between gap-3 px-3.5 py-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={
                                allowed
                                  ? "grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[var(--stu-success-bg)] text-[var(--success)]"
                                  : "grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[var(--stu-danger-bg)] text-[var(--destructive)]"
                              }
                              aria-hidden="true"
                            >
                              {allowed ? (
                                <CheckCircle2 className="h-4 w-4" />
                              ) : (
                                <XCircle className="h-4 w-4" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 font-display text-sm font-bold text-foreground">
                                <MealIcon
                                  className="h-3.5 w-3.5 text-muted-foreground"
                                  aria-hidden="true"
                                />
                                <span>{log.meal}</span>
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {formatTimestamp(log.timestamp)}
                              </div>
                              {!allowed && log.denialReason && (
                                <div className="mt-0.5 text-xs font-medium text-destructive">
                                  {log.denialReason}
                                </div>
                              )}
                            </div>
                          </div>
                          <StudentStatusPill
                            tone={allowed ? "used" : "denied"}
                            label={allowed ? "Allowed" : "Denied"}
                            showIcon={false}
                          />
                        </li>
                      );
                    })}
                  </ol>
                </section>
              ))}
            </div>
          )}
        </StudentCard>
      </div>

      {/* Right Rail: 30-Day Meal Usage Summary + Kitchen Wrapped */}
      <div className="space-y-4 lg:col-span-4 lg:sticky lg:top-[5.25rem]">
        <StudentCard variant="wallet" className="stu-wallet-hero space-y-3 p-5">
          <div className="stu-wallet-muted text-[11px] font-semibold uppercase tracking-[0.1em]">
            Your dining stats
          </div>
          <h2 className="font-display text-xl font-bold text-[#FAF8EF]">Kitchen Wrapped</h2>
          <p className="stu-wallet-muted text-xs leading-relaxed">
            See your total scanned meals, favourite meal window, and estimated savings.
          </p>
          <div className="stu-wrapped-trigger pt-1">
            <Suspense fallback={<div className="stu-skeleton h-11 w-full rounded-full" />}>
              <WrappedStatsDialog wrappedData={wrappedData} />
            </Suspense>
          </div>
        </StudentCard>

        <StudentCard className="space-y-3 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <h2 className="font-display text-base font-bold text-foreground">Last 30 days</h2>
            </div>
            {!usageQ.isLoading && !usageQ.isError && (
              <StudentStatusPill
                tone="active"
                label={`${totalMeals30d} meal${totalMeals30d === 1 ? "" : "s"}`}
                showIcon={false}
              />
            )}
          </div>

          {usageQ.isLoading ? (
            <div className="space-y-2" aria-hidden="true">
              <div className="stu-skeleton h-10 w-full" />
              <div className="stu-skeleton h-10 w-full" />
            </div>
          ) : usageQ.isError ? (
            <div className="text-xs text-muted-foreground space-y-2">
              <p>Couldn&apos;t load your 30-day meal summary.</p>
              <button
                type="button"
                onClick={() => usageQ.refetch()}
                className="stu-btn stu-btn-secondary min-h-[38px] px-3.5 text-xs"
              >
                Retry
              </button>
            </div>
          ) : usageDays.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No meal usage recorded in the past 30 days.
            </p>
          ) : (
            <div className="space-y-2">
              <div className="max-h-[308px] space-y-1.5 overflow-y-auto pr-1">
                {usageDays.slice(0, 14).map((day) => (
                  <div
                    key={day.date}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border bg-background/60 px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-foreground">{formatDate(day.date)}</span>
                    <div className="flex items-center gap-1.5" aria-label={`Meals on ${day.date}`}>
                      {(["Breakfast", "Lunch", "Dinner"] as Meal[]).map((meal) => {
                        const eaten = day.usedMeals[meal];
                        const short = meal[0];
                        return (
                          <span
                            key={meal}
                            title={`${meal}: ${eaten ? "Eaten" : "Not scanned"}`}
                            className={cn(
                              "grid h-6 w-6 place-items-center rounded-full text-[10px] font-bold",
                              eaten
                                ? "bg-[#123D29] text-[#FAF8EF] dark:bg-[#8BD4A4] dark:text-[#0F2418]"
                                : "bg-muted text-muted-foreground/60",
                            )}
                          >
                            {short}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
              {usageDays.length > 6 && (
                <p className="text-center text-[11px] text-muted-foreground">
                  Showing latest {Math.min(usageDays.length, 14)} recorded day
                  {usageDays.length === 1 ? "" : "s"} · scroll for more
                </p>
              )}
            </div>
          )}
        </StudentCard>
      </div>
    </div>
  );
}
