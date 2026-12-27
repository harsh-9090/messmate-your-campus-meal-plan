import {
  AlertTriangle,
  Calendar,
  CalendarOff,
  Lock,
  ScanLine,
  ShieldAlert,
  Sun,
} from "lucide-react";
import { QRCanvas } from "@/components/messmate/QRCanvas";
import { ImagePreview } from "@/components/messmate/ImagePreview";
import { formatDate, formatINR } from "@/lib/messmate/dateHelpers";
import type { MealWindow, Member } from "@/lib/messmate/types";
import { StudentCard, StudentStatusPill, type StudentStatusTone } from "../StudentPrimitives";

interface StudentMealPassProps {
  member: Member;
  windows: MealWindow[];
  statusMeta: { tone: StudentStatusTone; label: string };
  startsIn: number;
  isFuturePlan: boolean;
  expired: boolean;
  locked: boolean;
  inGracePeriod: boolean;
  graceDaysLeft: number;
  isFullySkippedToday: boolean;
  onRenewClick: () => void;
}

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export function StudentMealPass({
  member,
  windows,
  statusMeta,
  startsIn,
  isFuturePlan,
  expired,
  locked,
  inGracePeriod,
  graceDaysLeft,
  isFullySkippedToday,
  onRenewClick,
}: StudentMealPassProps) {
  const sub = member.subscription;
  const validityText =
    sub.startDate && sub.endDate
      ? `${formatDate(sub.startDate)} – ${formatDate(sub.endDate)}`
      : null;

  return (
    <div className="space-y-4">
      {/* Wallet-Inspired Digital Meal Pass */}
      <section aria-label="Digital QR meal pass" className="stu-wallet-hero stu-card-wallet">
        <div className="stu-wallet-glow" aria-hidden="true" />
        <div className="stu-wallet-ring" aria-hidden="true" />

        {/* Pass Identity Header */}
        <div className="relative z-10 p-5 pb-4 sm:p-6 sm:pb-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/apple-touch-icon.png"
                alt=""
                width={34}
                height={34}
                className="h-8.5 w-8.5 shrink-0 rounded-full border border-white/25 object-cover"
              />
              <div className="min-w-0">
                <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#D3E2D6]">
                  Mom&apos;s Kitchen
                </div>
                <div className="truncate font-display text-sm font-bold text-[#FAF8EF]">
                  Digital Meal Pass
                </div>
              </div>
            </div>

            <span className="stu-pill stu-pill--butter shrink-0">{statusMeta.label}</span>
          </div>

          <div className="flex items-center gap-3.5 rounded-2xl border border-white/12 bg-white/[0.06] p-3.5">
            <div className="h-13 w-13 shrink-0 overflow-hidden rounded-full border-2 border-[#E4F2DF]/40 bg-[#1B5038] grid place-items-center font-display text-base font-bold text-[#FAF8EF]">
              {member.photoUrl ? (
                <ImagePreview
                  src={member.photoUrl}
                  alt={member.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                getInitials(member.name)
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate font-display text-base font-bold text-[#FAF8EF] sm:text-lg">
                {member.name}
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#D3E2D6]">
                <span className="font-semibold text-[#F5DF83]">{member.memberId}</span>
                <span>·</span>
                <span>{sub.planLabel}</span>
                {sub.dietType && (
                  <>
                    <span>·</span>
                    <span>{sub.dietType}</span>
                  </>
                )}
              </div>
              {validityText && (
                <div className="mt-1 text-[11px] text-[#C6DACB]">Valid {validityText}</div>
              )}
            </div>
          </div>
        </div>

        {/* Ticket Notch Divider */}
        <div className="stu-pass-divider" aria-hidden="true">
          <span className="stu-pass-notch stu-pass-notch--left" />
          <span className="stu-pass-dash" />
          <span className="stu-pass-notch stu-pass-notch--right" />
        </div>

        {/* Pure-White Unobstructed QR Body */}
        <div className="relative z-10 p-4 pt-3 sm:p-6 sm:pt-4">
          <div className="stu-qr-frame rounded-[22px] bg-white p-4 text-[#123D29] shadow-sm grid place-items-center sm:p-5">
            {isFuturePlan ? (
              <div className="flex max-w-xs flex-col items-center gap-2.5 py-8 text-center">
                <span className="grid h-12 w-12 place-items-center rounded-full bg-[#EDF3ED] text-[#123D29]">
                  <Calendar className="h-6 w-6" aria-hidden="true" />
                </span>
                <div className="font-display text-lg font-bold text-[#123D29]">
                  Starts in {startsIn} day{startsIn === 1 ? "" : "s"}
                </div>
                <p className="text-xs leading-relaxed text-[#526557]">
                  Your membership begins on {formatDate(sub.startDate)}. Your QR code will appear
                  here automatically on that date.
                </p>
              </div>
            ) : locked ? (
              <div className="flex max-w-xs flex-col items-center gap-3 py-8 text-center">
                <span className="grid h-12 w-12 place-items-center rounded-full bg-[#FCEAE7] text-[#9E3024]">
                  <Lock className="h-6 w-6" aria-hidden="true" />
                </span>
                <div className="font-display text-lg font-bold text-[#9E3024]">
                  {expired ? "Plan expired" : "Payment pending"}
                </div>
                <p className="text-xs leading-relaxed text-[#526557]">
                  {expired
                    ? "Your current plan has ended. Request a renewal to reactivate your QR meal pass."
                    : `Your membership has a pending balance${sub.dueAmount > 0 ? ` of ${formatINR(sub.dueAmount)}` : ""}. Please clear payment at the mess office.`}
                </p>
                {expired && (
                  <button
                    type="button"
                    onClick={onRenewClick}
                    className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-full bg-[#123D29] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#1B5038]"
                  >
                    Renew membership
                  </button>
                )}
              </div>
            ) : isFullySkippedToday ? (
              <div className="flex max-w-xs flex-col items-center gap-2.5 py-8 text-center">
                <span className="grid h-12 w-12 place-items-center rounded-full bg-[#FDF3D1] text-[#895600]">
                  <CalendarOff className="h-6 w-6" aria-hidden="true" />
                </span>
                <div className="font-display text-lg font-bold text-[#123D29]">
                  Meals paused today
                </div>
                <p className="text-xs leading-relaxed text-[#526557]">
                  You&apos;ve paused all meals for today, so no QR pass is required.
                </p>
              </div>
            ) : (
              <div className="flex w-full flex-col items-center gap-3.5">
                {inGracePeriod && (
                  <StudentStatusPill
                    tone="warning"
                    label={`Grace period: ${graceDaysLeft} day${graceDaysLeft === 1 ? "" : "s"} left to pay`}
                  />
                )}
                <QRCanvas
                  meals={sub.meals}
                  windows={windows}
                  size={224}
                  allowFullscreen
                  memberName={member.name}
                  memberId={member.memberId}
                  planLabel={sub.planLabel}
                />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Clear, Concise Scanning Instructions */}
      <StudentCard className="space-y-3 p-4 sm:p-5">
        <h2 className="font-display text-sm font-bold text-foreground">
          How to scan at the counter
        </h2>
        <ul className="grid grid-cols-1 gap-2.5 text-xs text-muted-foreground sm:grid-cols-3">
          <li className="flex items-start gap-2.5 rounded-2xl border border-border bg-background/70 p-3">
            <ScanLine
              className="mt-0.5 h-4 w-4 shrink-0 text-[#123D29] dark:text-[#E4F2DF]"
              aria-hidden="true"
            />
            <span>Select your active meal tab and hold steady at the scanner.</span>
          </li>
          <li className="flex items-start gap-2.5 rounded-2xl border border-border bg-background/70 p-3">
            <Sun
              className="mt-0.5 h-4 w-4 shrink-0 text-[#123D29] dark:text-[#E4F2DF]"
              aria-hidden="true"
            />
            <span>Turn up screen brightness or tap Full-screen QR for faster reading.</span>
          </li>
          <li className="flex items-start gap-2.5 rounded-2xl border border-border bg-background/70 p-3">
            <ShieldAlert
              className="mt-0.5 h-4 w-4 shrink-0 text-[#123D29] dark:text-[#E4F2DF]"
              aria-hidden="true"
            />
            <span>Keep your pass private — screenshots should not be shared with others.</span>
          </li>
        </ul>
        {inGracePeriod && (
          <div className="flex items-start gap-2 rounded-2xl border border-[#895600]/25 bg-[#FDF3D1] p-3 text-xs font-medium text-[#895600]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Your pass is active during the grace period. Complete payment at the mess office
              before it expires.
            </span>
          </div>
        )}
      </StudentCard>
    </div>
  );
}
