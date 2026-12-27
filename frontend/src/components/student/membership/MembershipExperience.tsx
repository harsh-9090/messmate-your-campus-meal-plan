import { Suspense, lazy, useState } from "react";
import {
  AlertCircle,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  Phone,
  RefreshCw,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubscriptionBar } from "@/components/messmate/SubscriptionBar";
import { formatDate, formatINR } from "@/lib/messmate/dateHelpers";
import { MEALS } from "@/lib/messmate/constants";
import type { BrandConfig, Meal, Plan, RenewalRequest, Subscription } from "@/lib/messmate/types";
import { StudentCard, StudentEmptyState, StudentStatusPill } from "../StudentPrimitives";

const WrappedStatsDialog = lazy(() =>
  import("@/components/messmate/MemberExtras").then((m) => ({
    default: m.WrappedStatsDialog,
  })),
);

interface MembershipExperienceProps {
  sub: Subscription;
  isActive: boolean;
  daysLeft: number;
  startsIn: number;
  isFuturePlan: boolean;
  expired: boolean;
  inGracePeriod: boolean;
  graceDaysLeft: number;
  todaysUsed: Record<Meal, boolean>;
  todaysSkips: Meal[];
  todayStr: string;
  plans: Plan[] | undefined;
  plansLoading: boolean;
  plansError: boolean;
  onRetryPlans: () => void;
  pendingRenewal: RenewalRequest | null | undefined;
  onSubmitRenewal: (payload: { planId: string; startDate: string }, onDone: () => void) => void;
  isSubmittingRenewal: boolean;
  wrappedData: unknown;
  brandConfig: BrandConfig | undefined;
  showRenewalDialog: boolean;
  setShowRenewalDialog: (open: boolean) => void;
}

export function MembershipExperience({
  sub,
  isActive,
  daysLeft,
  startsIn,
  isFuturePlan,
  expired,
  inGracePeriod,
  graceDaysLeft,
  todaysUsed,
  todaysSkips,
  todayStr,
  plans,
  plansLoading,
  plansError,
  onRetryPlans,
  pendingRenewal,
  onSubmitRenewal,
  isSubmittingRenewal,
  wrappedData,
  brandConfig,
  showRenewalDialog,
  setShowRenewalDialog,
}: MembershipExperienceProps) {
  const [selectedPlanId, setSelectedPlanId] = useState(sub.planId);
  const [startDate, setStartDate] = useState(todayStr);

  const endsToday = daysLeft === 0;
  const expiringSoon = !expired && !isFuturePlan && daysLeft <= 7;
  const renewalEligible = !pendingRenewal && (expired || expiringSoon || !isActive);

  const statusPill = !isActive
    ? { tone: "expired" as const, label: "Inactive" }
    : isFuturePlan
      ? { tone: "pending" as const, label: `Starts in ${startsIn}d` }
      : expired
        ? { tone: "expired" as const, label: "Expired" }
        : !sub.isPaid && inGracePeriod
          ? { tone: "warning" as const, label: `Grace · ${graceDaysLeft}d` }
          : !sub.isPaid
            ? { tone: "expired" as const, label: "Payment pending" }
            : endsToday
              ? { tone: "warning" as const, label: "Ends today" }
              : expiringSoon
                ? { tone: "warning" as const, label: `Expiring · ${daysLeft}d` }
                : { tone: "active" as const, label: "Active" };

  const activePlans = (plans ?? []).filter((p) => p.isActive !== false);
  const cleanPhone = brandConfig?.contactNumber?.trim();
  const telHref = cleanPhone ? `tel:${cleanPhone.replace(/[^\d+]/g, "")}` : null;

  const openRenewalModal = () => {
    setSelectedPlanId(sub.planId);
    setStartDate(todayStr);
    setShowRenewalDialog(true);
  };

  return (
    <div className="space-y-4">
      {/* Primary Membership Wallet Card */}
      <StudentCard variant="wallet" className="stu-wallet-hero p-5 sm:p-6 space-y-5">
        <div className="stu-wallet-glow" aria-hidden="true" />
        <div className="stu-wallet-ring" aria-hidden="true" />

        <div className="relative z-10 space-y-5">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="stu-wallet-muted text-[11px] font-semibold uppercase tracking-[0.1em]">
                Current membership
              </div>
              <h2 className="mt-1 font-display text-2xl font-bold text-[#FAF8EF]">
                {sub.planLabel}
              </h2>
              <div className="stu-wallet-muted mt-0.5 text-sm">
                {formatINR(sub.pricePerMonth)} / month
                {sub.dietType ? ` · ${sub.dietType}` : ""}
              </div>
            </div>
            <StudentStatusPill
              tone={statusPill.tone}
              label={statusPill.label}
              className="shrink-0"
            />
          </div>

          {/* Real Dates & Billing Summary */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/14 bg-white/[0.06] p-3">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[#C6DACB]">
                Start date
              </div>
              <div className="mt-0.5 text-xs font-bold text-[#FAF8EF] sm:text-sm">
                {formatDate(sub.startDate)}
              </div>
            </div>
            <div className="rounded-2xl border border-white/14 bg-white/[0.06] p-3">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[#C6DACB]">
                Expiry date
              </div>
              <div className="mt-0.5 text-xs font-bold text-[#FAF8EF] sm:text-sm">
                {formatDate(sub.endDate)}
              </div>
            </div>
            <div className="col-span-2 rounded-2xl border border-white/14 bg-white/[0.06] p-3 sm:col-span-1">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[#C6DACB]">
                Payment
              </div>
              <div className="mt-0.5 text-xs font-bold text-[#FAF8EF] sm:text-sm">
                {sub.isPaid
                  ? "Paid"
                  : sub.dueAmount > 0
                    ? `Due ${formatINR(sub.dueAmount)}`
                    : "Pending"}
              </div>
              {sub.amountPaid > 0 && (
                <div className="text-[11px] text-[#C6DACB]">
                  Recorded: {formatINR(sub.amountPaid)}
                </div>
              )}
            </div>
          </div>

          {/* Progress Bar */}
          <div className="rounded-2xl border border-border bg-card p-4 text-card-foreground">
            <SubscriptionBar sub={sub} />
          </div>

          {/* Renewal Status / Primary Action */}
          <div className="space-y-2.5 border-t border-white/15 pt-4">
            {pendingRenewal ? (
              <div className="rounded-2xl border border-[#F5DF83]/40 bg-[#F5DF83]/15 p-3.5 text-xs text-[#FAF8EF]">
                <div className="flex items-center gap-2 font-bold text-[#F5DF83]">
                  <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Renewal request pending</span>
                </div>
                <p className="mt-1 text-[#E4F2DF] leading-relaxed">
                  {pendingRenewal.plan_label
                    ? `Requested ${pendingRenewal.plan_label} starting `
                    : "Requested renewal starting "}
                  <strong className="font-semibold text-[#FAF8EF]">
                    {formatDate(pendingRenewal.start_date)}
                  </strong>
                  . Complete payment at the mess office to activate.
                </p>
              </div>
            ) : renewalEligible ? (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#E4F2DF]">
                  {expired
                    ? "Your membership has expired. Submit a renewal request below."
                    : "Your plan is nearing expiry. Renew early to avoid interruption."}
                </div>
                <button
                  type="button"
                  onClick={openRenewalModal}
                  className="stu-btn stu-btn-butter w-full"
                >
                  <CreditCard className="h-4 w-4" aria-hidden="true" />
                  <span>Request renewal</span>
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-[#D3E2D6]">
                  Active until {formatDate(sub.endDate)}
                  {sub.renewalCount > 0
                    ? ` · ${sub.renewalCount} renewal${sub.renewalCount === 1 ? "" : "s"}`
                    : ""}
                </span>
                <button
                  type="button"
                  onClick={openRenewalModal}
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-4 text-xs font-semibold text-[#FAF8EF] transition-colors hover:bg-white/20"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>View plans / renew</span>
                </button>
              </div>
            )}
          </div>

          <div className="stu-wrapped-trigger">
            <Suspense fallback={<div className="stu-skeleton h-11 w-full rounded-full" />}>
              <WrappedStatsDialog wrappedData={wrappedData} />
            </Suspense>
          </div>
        </div>
      </StudentCard>

      {/* Meal Allowances Today */}
      <StudentCard className="space-y-3 p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-foreground">Meal allowances</h3>
          <span className="text-xs font-medium text-muted-foreground">
            {sub.meals.length} meal{sub.meals.length === 1 ? "" : "s"} / day
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {MEALS.map((meal) => {
            const included = sub.meals.includes(meal);
            const used = todaysUsed[meal];
            const skipped = todaysSkips.includes(meal);
            const pill = !included
              ? { tone: "neutral" as const, label: "Not in plan" }
              : skipped
                ? { tone: "paused" as const, label: "Paused" }
                : used
                  ? { tone: "used" as const, label: "Used" }
                  : { tone: "active" as const, label: "Included" };

            return (
              <div
                key={meal}
                className={cn(
                  "rounded-2xl border p-3 text-center space-y-1.5",
                  included
                    ? "border-border bg-background/70"
                    : "border-border bg-muted/40 opacity-70",
                )}
              >
                <div className="font-display text-xs font-bold text-foreground sm:text-sm">
                  {meal}
                </div>
                <StudentStatusPill
                  tone={pill.tone}
                  label={pill.label}
                  showIcon={false}
                  className="text-[10px] px-2 py-0.5"
                />
              </div>
            );
          })}
        </div>
      </StudentCard>

      {/* Billing & Receipts Note (Honest Backend Boundary) */}
      <StudentCard className="space-y-2.5 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-foreground">Payments & receipts</h3>
          {telHref && (
            <a
              href={telHref}
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-background px-3.5 text-xs font-semibold text-foreground transition-colors hover:bg-secondary"
            >
              <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Call office</span>
            </a>
          )}
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {sub.dueAmount > 0
            ? `Outstanding balance for this cycle: ${formatINR(sub.dueAmount)}. `
            : ""}
          Detailed payment receipts and past invoices are managed at the mess office.
        </p>
      </StudentCard>

      {/* Renewal Request Modal with Real Plan Cards */}
      <Dialog open={showRenewalDialog} onOpenChange={setShowRenewalDialog}>
        <DialogContent className="w-[94vw] max-w-lg rounded-3xl p-5 sm:p-6 max-h-[90svh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display text-xl font-bold">
              Request plan renewal
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Select an active meal plan and your preferred start date. Requests are activated after
              payment at the mess office.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Available plans
              </div>

              {plansLoading ? (
                <div className="space-y-2" aria-hidden="true">
                  <div className="stu-skeleton h-16 w-full" />
                  <div className="stu-skeleton h-16 w-full" />
                </div>
              ) : plansError ? (
                <div className="rounded-2xl border border-[#9E3024]/25 bg-[#FCEAE7] p-4 text-center text-xs text-[#9E3024] space-y-2">
                  <AlertCircle className="mx-auto h-5 w-5" aria-hidden="true" />
                  <div>Couldn&apos;t load available plans right now.</div>
                  <button
                    type="button"
                    onClick={onRetryPlans}
                    className="stu-btn stu-btn-secondary min-h-[38px] px-4 text-xs"
                  >
                    Retry
                  </button>
                </div>
              ) : activePlans.length === 0 ? (
                <StudentEmptyState
                  icon={CalendarDays}
                  title="No plans available"
                  description="Please contact the mess office to renew your subscription."
                  className="py-5"
                />
              ) : (
                <div
                  role="radiogroup"
                  aria-label="Choose a membership plan"
                  className="space-y-2 max-h-[260px] overflow-y-auto pr-1"
                >
                  {activePlans.map((plan) => {
                    const selected = (selectedPlanId || sub.planId) === plan.planId;
                    const isCurrent = plan.planId === sub.planId;
                    return (
                      <button
                        key={plan.planId}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => setSelectedPlanId(plan.planId)}
                        className={cn(
                          "flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition-colors",
                          selected
                            ? "border-[#123D29] bg-[#E4F2DF]/60 dark:border-[#F5DF83] dark:bg-[#22382C]"
                            : "border-border bg-card hover:bg-secondary/40",
                        )}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-display text-sm font-bold text-foreground">
                              {plan.label}
                            </span>
                            {isCurrent && (
                              <span className="stu-pill stu-pill--neutral text-[10px] px-2 py-0.5">
                                Current
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-xs text-muted-foreground">
                            {plan.meals.join(" · ")}
                            {plan.dietType ? ` · ${plan.dietType}` : ""}
                            {plan.durationMonths > 1 ? ` · ${plan.durationMonths} months` : ""}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2.5">
                          <div className="text-right">
                            <div className="font-display text-sm font-bold text-foreground">
                              {formatINR(plan.pricePerMonth)}
                            </div>
                            <div className="text-[10px] text-muted-foreground">/ month</div>
                          </div>
                          <span
                            className={cn(
                              "grid h-5 w-5 place-items-center rounded-full border",
                              selected
                                ? "border-[#123D29] bg-[#123D29] text-white dark:border-[#F5DF83] dark:bg-[#F5DF83] dark:text-[#123D29]"
                                : "border-border",
                            )}
                            aria-hidden="true"
                          >
                            {selected && <Check className="h-3 w-3" />}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <Label
                htmlFor="renew-start-date"
                className="text-xs font-bold uppercase tracking-wider text-muted-foreground"
              >
                Preferred start date
              </Label>
              <Input
                id="renew-start-date"
                type="date"
                min={todayStr}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="min-h-[44px] rounded-xl"
              />
            </div>

            <button
              type="button"
              className="stu-btn stu-btn-primary w-full"
              disabled={
                isSubmittingRenewal || plansLoading || activePlans.length === 0 || !startDate
              }
              onClick={() => {
                onSubmitRenewal(
                  {
                    planId: selectedPlanId || sub.planId,
                    startDate,
                  },
                  () => setShowRenewalDialog(false),
                );
              }}
            >
              {isSubmittingRenewal ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Submit renewal request</span>
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
