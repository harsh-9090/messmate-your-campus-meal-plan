import { ArrowRight, CheckCircle2, Clock, QrCode } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/messmate/dateHelpers";
import type { Meal, Member } from "@/lib/messmate/types";
import { MEALS } from "@/lib/messmate/constants";

interface DigitalMembershipCardProps {
  member: Member;
  statusLabel: string;
  todaysUsed: Record<Meal, boolean>;
  activeMeal?: Meal | null;
  onOpenPass: () => void;
}

export function DigitalMembershipCard({
  member,
  statusLabel,
  todaysUsed,
  activeMeal,
  onOpenPass,
}: DigitalMembershipCardProps) {
  const sub = member.subscription;
  const validityLabel =
    sub.startDate && sub.endDate
      ? `${formatDate(sub.startDate)} – ${formatDate(sub.endDate)}`
      : null;

  return (
    <section
      aria-label="Digital membership card"
      className="stu-wallet-hero stu-card-wallet p-5 sm:p-6"
    >
      {/* Subtle decorative rings inspired by modern digital wallets */}
      <div className="stu-wallet-glow" aria-hidden="true" />
      <div className="stu-wallet-ring" aria-hidden="true" />

      <div className="relative z-10 flex flex-col gap-5">
        {/* Card header: brand crest + status */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/apple-touch-icon.png"
              alt=""
              width={36}
              height={36}
              className="h-9 w-9 shrink-0 rounded-full border border-white/25 object-cover"
            />
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#D3E2D6]">
                Mom&apos;s Kitchen Pass
              </div>
              <div className="truncate font-display text-lg font-bold text-[#FAF8EF]">
                {sub.planLabel}
              </div>
            </div>
          </div>

          <span className="stu-pill stu-pill--butter shrink-0">{statusLabel}</span>
        </div>

        {/* Member identity row */}
        <div className="grid grid-cols-2 gap-4 rounded-2xl border border-white/12 bg-white/[0.06] px-4 py-3">
          <div className="min-w-0">
            <div className="text-[11px] font-medium uppercase tracking-wider text-[#C6DACB]">
              Student
            </div>
            <div className="mt-0.5 truncate font-display text-sm font-bold text-[#FAF8EF] sm:text-[15px]">
              {member.name}
            </div>
          </div>
          <div className="min-w-0 text-right">
            <div className="text-[11px] font-medium uppercase tracking-wider text-[#C6DACB]">
              Member ID
            </div>
            <div className="mt-0.5 font-display text-sm font-bold tracking-wide text-[#F5DF83] sm:text-[15px]">
              {member.memberId}
            </div>
          </div>
        </div>

        {/* Plan meal indicators */}
        <div className="flex flex-wrap items-center gap-2">
          {MEALS.filter((m) => sub.meals.includes(m)).map((meal) => {
            const used = todaysUsed[meal];
            const isLive = activeMeal === meal && !used;
            return (
              <span
                key={meal}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold",
                  used
                    ? "border-[#E4F2DF]/30 bg-[#E4F2DF]/15 text-[#E4F2DF]"
                    : isLive
                      ? "border-[#F5DF83]/60 bg-[#F5DF83]/20 text-[#F5DF83]"
                      : "border-white/18 bg-white/[0.06] text-[#D3E2D6]",
                )}
              >
                {used ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>{meal}</span>
              </span>
            );
          })}
          {sub.dietType && (
            <span className="rounded-full border border-white/18 bg-white/[0.06] px-2.5 py-1 text-xs font-semibold text-[#D3E2D6]">
              {sub.dietType}
            </span>
          )}
        </div>

        {/* Validity + prominent QR Pass action */}
        <div className="flex flex-col gap-3 border-t border-white/15 pt-4 sm:flex-row sm:items-center sm:justify-between">
          {validityLabel && (
            <div className="min-w-0">
              <div className="text-[11px] font-medium uppercase tracking-wider text-[#C6DACB]">
                Valid dates
              </div>
              <div className="mt-0.5 text-xs font-semibold text-[#FAF8EF]">{validityLabel}</div>
            </div>
          )}

          <button
            type="button"
            onClick={onOpenPass}
            className="stu-btn stu-btn-butter w-full sm:w-auto sm:shrink-0"
          >
            <QrCode className="h-4 w-4" aria-hidden="true" />
            <span>Open QR pass</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
