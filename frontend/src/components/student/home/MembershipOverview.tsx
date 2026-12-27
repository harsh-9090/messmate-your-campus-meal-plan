import { ArrowRight, CalendarDays, Clock, CreditCard, Utensils } from "lucide-react";
import { differenceInCalendarDays, parseISO } from "date-fns";
import { daysElapsed, formatDate, formatINR } from "@/lib/messmate/dateHelpers";
import type { RenewalRequest, Subscription } from "@/lib/messmate/types";
import { StudentCard, StudentStatusPill } from "../StudentPrimitives";

interface MembershipOverviewProps {
  sub: Subscription;
  daysLeft: number;
  mealsUsedToday: number;
  totalMealsAllTime?: number;
  pendingRenewal: RenewalRequest | null | undefined;
  onRenewClick: () => void;
}

export function MembershipOverview({
  sub,
  daysLeft,
  mealsUsedToday,
  totalMealsAllTime,
  pendingRenewal,
  onRenewClick,
}: MembershipOverviewProps) {
  const expired = daysLeft < 0;
  const endsToday = daysLeft === 0;
  const expiringSoon = !expired && daysLeft <= 7;

  // Accurate day-based progress strictly from start/end calendar dates
  const hasValidRange = Boolean(sub.startDate && sub.endDate);
  const totalDays = hasValidRange
    ? Math.max(1, differenceInCalendarDays(parseISO(sub.endDate), parseISO(sub.startDate)))
    : 0;
  const elapsedDays = hasValidRange
    ? Math.min(totalDays, Math.max(0, daysElapsed(sub.startDate)))
    : 0;
  const pct = totalDays > 0 ? Math.min(100, Math.max(0, (elapsedDays / totalDays) * 100)) : 0;

  const mealsInPlanToday = sub.meals.length;
  const remainingToday = Math.max(0, mealsInPlanToday - mealsUsedToday);

  return (
    <StudentCard className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-base font-bold text-foreground">Membership overview</h2>
        {pendingRenewal ? (
          <StudentStatusPill tone="pending" label="Renewal pending" />
        ) : expired ? (
          <StudentStatusPill tone="expired" label="Expired" />
        ) : !sub.isPaid ? (
          <StudentStatusPill
            tone="warning"
            label={sub.dueAmount > 0 ? `Due ${formatINR(sub.dueAmount)}` : "Payment pending"}
          />
        ) : expiringSoon ? (
          <StudentStatusPill
            tone="warning"
            label={endsToday ? "Ends today" : `${daysLeft}d left`}
          />
        ) : (
          <StudentStatusPill tone="active" label="Paid" />
        )}
      </div>

      {/* Compact factual metrics */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        <div className="rounded-2xl border border-border bg-background/70 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
            <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Days left</span>
          </div>
          <div className="mt-1 font-display text-xl font-bold text-foreground leading-tight">
            {expired ? "0" : endsToday ? "Today" : daysLeft}
          </div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">
            {expired ? `Ended ${formatDate(sub.endDate)}` : `Until ${formatDate(sub.endDate)}`}
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-background/70 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
            <Utensils className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Today</span>
          </div>
          <div className="mt-1 font-display text-xl font-bold text-foreground leading-tight">
            {mealsUsedToday}
            <span className="text-sm font-medium text-muted-foreground">/{mealsInPlanToday}</span>
          </div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">
            {remainingToday === 0
              ? "All meals used"
              : `${remainingToday} meal${remainingToday === 1 ? "" : "s"} left`}
          </div>
        </div>

        <div className="col-span-2 rounded-2xl border border-border bg-background/70 p-3 sm:col-span-1">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
            <CreditCard className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{typeof totalMealsAllTime === "number" ? "Meals eaten" : "Billing"}</span>
          </div>
          <div className="mt-1 font-display text-xl font-bold text-foreground leading-tight">
            {typeof totalMealsAllTime === "number"
              ? totalMealsAllTime
              : sub.isPaid
                ? "Paid"
                : formatINR(sub.dueAmount)}
          </div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">
            {sub.isPaid
              ? sub.renewalCount > 0
                ? `${sub.renewalCount} renewal${sub.renewalCount === 1 ? "" : "s"}`
                : "Active cycle paid"
              : sub.dueAmount > 0
                ? `Due: ${formatINR(sub.dueAmount)}`
                : "Office confirmation"}
          </div>
        </div>
      </div>

      {/* Accurate plan cycle progress bar */}
      {hasValidRange && totalDays > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              Day {elapsedDays} of {totalDays}
            </span>
            <span>
              {expired
                ? "Plan ended"
                : endsToday
                  ? "Final day"
                  : `${daysLeft} day${daysLeft === 1 ? "" : "s"} remaining`}
            </span>
          </div>
          <div
            className="h-2.5 w-full overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuenow={Math.round(pct)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Membership cycle progress"
          >
            <div
              className="h-full rounded-full bg-[#123D29] dark:bg-[#E4F2DF] transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      )}

      {/* Contextual renewal action */}
      {(expired || expiringSoon || pendingRenewal) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          {pendingRenewal ? (
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <Clock className="h-3.5 w-3.5 shrink-0 text-warning" aria-hidden="true" />
              <span>Renewal request awaiting office approval.</span>
            </div>
          ) : (
            <>
              <span className="text-xs text-muted-foreground">
                {expired
                  ? "Renew to restore your dining pass."
                  : "Renew early to avoid missing a meal."}
              </span>
              <button
                type="button"
                onClick={onRenewClick}
                className="stu-btn stu-btn-primary min-h-[40px] px-4 text-xs"
              >
                Renew plan <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      )}
    </StudentCard>
  );
}
