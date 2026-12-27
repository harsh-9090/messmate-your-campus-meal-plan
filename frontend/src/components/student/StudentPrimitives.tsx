import type { ReactNode } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  PauseCircle,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

/* ── Page Header (enforces exactly one semantic <h1> per view) ── */
export function StudentPageHeader({
  title,
  subtitle,
  accent,
  action,
  className,
}: {
  title: string;
  subtitle?: string;
  accent?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("stu-page-header", className)}>
      <div className="min-w-0">
        <h1 className="stu-page-title">{title}</h1>
        {accent && <p className="stu-page-accent">{accent}</p>}
        {subtitle && <p className="stu-page-subtitle">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </header>
  );
}

/* ── Surface Cards ────────────────────────────────────────────── */
type CardVariant = "default" | "wallet" | "mint" | "butter";

const CARD_CLASS: Record<CardVariant, string> = {
  default: "stu-card",
  wallet: "stu-card-wallet",
  mint: "stu-card-mint",
  butter: "stu-card-butter",
};

export function StudentCard({
  variant = "default",
  className,
  children,
}: {
  variant?: CardVariant;
  className?: string;
  children: ReactNode;
}) {
  return <section className={cn(CARD_CLASS[variant], "p-4 sm:p-5", className)}>{children}</section>;
}

/* ── Status Indicators (always pair colour with icon/label) ──── */
export type StudentStatusTone =
  | "active"
  | "used"
  | "pending"
  | "warning"
  | "paused"
  | "expired"
  | "denied"
  | "neutral"
  | "brand"
  | "butter";

const STATUS_ICON: Partial<Record<StudentStatusTone, LucideIcon>> = {
  active: CheckCircle2,
  used: CheckCircle2,
  pending: Clock,
  warning: AlertTriangle,
  paused: PauseCircle,
  expired: XCircle,
  denied: XCircle,
};

export function StudentStatusPill({
  tone = "neutral",
  label,
  showIcon = true,
  className,
}: {
  tone?: StudentStatusTone;
  label: string;
  showIcon?: boolean;
  className?: string;
}) {
  const Icon = STATUS_ICON[tone];
  return (
    <span className={cn("stu-pill", `stu-pill--${tone}`, className)}>
      {showIcon && Icon && <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />}
      <span>{label}</span>
    </span>
  );
}

/* ── Inline Notice ────────────────────────────────────────────── */
export function StudentInlineNotice({
  tone = "info",
  title,
  description,
  action,
  icon,
  className,
}: {
  tone?: "info" | "warning" | "danger" | "success";
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
  className?: string;
}) {
  const DefaultIcon =
    tone === "danger"
      ? AlertCircle
      : tone === "warning"
        ? AlertTriangle
        : tone === "success"
          ? CheckCircle2
          : Info;

  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn(
        "stu-notice flex-col sm:flex-row sm:items-center",
        `stu-notice--${tone}`,
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span className="mt-0.5 shrink-0" aria-hidden="true">
          {icon ?? <DefaultIcon className="h-4.5 w-4.5" />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="font-semibold leading-snug">{title}</div>
          {description && (
            <p className="mt-0.5 text-xs opacity-85 leading-relaxed">{description}</p>
          )}
        </div>
      </div>
      {action && <div className="flex shrink-0 items-center self-end sm:self-center">{action}</div>}
    </div>
  );
}

/* ── Empty State ──────────────────────────────────────────────── */
export function StudentEmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("stu-empty", className)}>
      <div className="stu-empty-icon" aria-hidden="true">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="font-display text-base font-semibold text-foreground">{title}</h3>
      {description && (
        <p className="max-w-xs text-xs text-muted-foreground leading-relaxed">{description}</p>
      )}
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}

/* ── Loading Skeletons (reduced-motion safe) ─────────────────── */
export function StudentShellSkeleton() {
  return (
    <div className="mk-student" aria-busy="true" aria-label="Loading student dashboard">
      <div className="stu-header">
        <div className="stu-header-inner">
          <div className="flex items-center gap-2.5">
            <div className="stu-skeleton h-8 w-8 rounded-full" />
            <div className="stu-skeleton h-4 w-28" />
          </div>
          <div className="flex items-center gap-2">
            <div className="stu-skeleton h-9 w-9 rounded-full" />
            <div className="stu-skeleton h-9 w-9 rounded-full" />
          </div>
        </div>
      </div>

      <main className="stu-main space-y-4">
        <div className="space-y-2">
          <div className="stu-skeleton h-8 w-48" />
          <div className="stu-skeleton h-4 w-64" />
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="stu-skeleton h-52 w-full rounded-[24px] lg:col-span-5" />
          <div className="stu-skeleton h-64 w-full rounded-[20px] lg:col-span-7" />
        </div>
      </main>

      <div className="stu-bottom-nav" aria-hidden="true">
        <div className="stu-bottom-list">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex flex-col items-center gap-1.5 py-2">
              <div className="stu-skeleton h-6 w-10 rounded-full" />
              <div className="stu-skeleton h-2.5 w-8" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function StudentCardSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="stu-card p-5 space-y-3" aria-hidden="true">
      <div className="stu-skeleton h-5 w-1/3" />
      {Array.from({ length: lines }).map((_, idx) => (
        <div key={idx} className="stu-skeleton h-10 w-full" />
      ))}
    </div>
  );
}
