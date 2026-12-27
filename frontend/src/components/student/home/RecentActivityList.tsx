import { ArrowRight, CheckCircle2, Clock, History, Ticket, XCircle } from "lucide-react";
import { formatDate, formatTimestamp } from "@/lib/messmate/dateHelpers";
import type { GuestPass, RenewalRequest, ScanLog } from "@/lib/messmate/types";
import { StudentCard, StudentEmptyState, StudentStatusPill } from "../StudentPrimitives";

interface RecentActivityListProps {
  logs: ScanLog[];
  logsLoading: boolean;
  pendingRenewal: RenewalRequest | null | undefined;
  guestPasses: GuestPass[];
  onViewHistory: () => void;
}

export function RecentActivityList({
  logs,
  logsLoading,
  pendingRenewal,
  guestPasses,
  onViewHistory,
}: RecentActivityListProps) {
  const recentLogs = logs.slice(0, 4);
  const activePasses = guestPasses
    .filter((gp) => gp.status === "pending_approval" || gp.status === "active")
    .slice(0, 2);

  const hasAnyActivity =
    recentLogs.length > 0 || Boolean(pendingRenewal) || activePasses.length > 0;

  return (
    <StudentCard className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-base font-bold text-foreground">Recent activity</h2>
        <button
          type="button"
          onClick={onViewHistory}
          className="inline-flex min-h-[44px] shrink-0 items-center gap-1 whitespace-nowrap px-1 text-xs font-semibold text-primary hover:underline bg-transparent border-0 cursor-pointer"
        >
          <span>View all</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {logsLoading ? (
        <div className="space-y-2.5" aria-hidden="true">
          <div className="stu-skeleton h-12 w-full" />
          <div className="stu-skeleton h-12 w-full" />
          <div className="stu-skeleton h-12 w-full" />
        </div>
      ) : !hasAnyActivity ? (
        <StudentEmptyState
          icon={History}
          title="No recent activity"
          description="Your meal check-ins, guest pass updates, and renewal requests will appear here."
          className="py-6"
        />
      ) : (
        <ol className="divide-y divide-border" aria-label="Recent student activity">
          {pendingRenewal && (
            <li className="flex items-center justify-between gap-3 py-3 first:pt-1">
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--stu-warning-bg)] text-[var(--warning)]"
                  aria-hidden="true"
                >
                  <Clock className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-foreground">
                    Renewal request submitted
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Starts {formatDate(pendingRenewal.start_date)}
                  </div>
                </div>
              </div>
              <StudentStatusPill tone="pending" label="Pending" showIcon={false} />
            </li>
          )}

          {activePasses.map((gp) => (
            <li key={`gp-${gp.id}`} className="flex items-center justify-between gap-3 py-3">
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-secondary text-[#123D29] dark:text-[#E4F2DF]"
                  aria-hidden="true"
                >
                  <Ticket className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-foreground">
                    Guest pass · {gp.guest_name}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {gp.meal} on {formatDate(gp.date)}
                  </div>
                </div>
              </div>
              <StudentStatusPill
                tone={gp.status === "active" ? "active" : "pending"}
                label={gp.status === "active" ? "Active" : "Pending"}
                showIcon={false}
              />
            </li>
          ))}

          {recentLogs.map((log) => {
            const allowed = log.status === "allowed";
            return (
              <li
                key={`log-${log.id}`}
                className="flex items-center justify-between gap-3 py-3 last:pb-1"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={
                      allowed
                        ? "grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--stu-success-bg)] text-[var(--success)]"
                        : "grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--stu-danger-bg)] text-[var(--destructive)]"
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
                    <div className="truncate text-sm font-semibold text-foreground">
                      {log.meal} check-in
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {formatTimestamp(log.timestamp)}
                    </div>
                    {!allowed && log.denialReason && (
                      <div className="mt-0.5 text-[11px] font-medium text-destructive">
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
      )}
    </StudentCard>
  );
}
