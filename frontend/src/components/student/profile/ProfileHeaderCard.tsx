import { useState } from "react";
import { Check, Copy, MailCheck, QrCode } from "lucide-react";
import { toast } from "sonner";
import { ImagePreview } from "@/components/messmate/ImagePreview";
import { formatDate } from "@/lib/messmate/dateHelpers";
import type { Member } from "@/lib/messmate/types";
import { StudentStatusPill, type StudentStatusTone } from "../StudentPrimitives";

interface ProfileHeaderCardProps {
  member: Member;
  statusMeta: { tone: StudentStatusTone; label: string };
  onOpenPass: () => void;
}

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function ProfileHeaderCard({ member, statusMeta, onOpenPass }: ProfileHeaderCardProps) {
  const [copied, setCopied] = useState(false);
  const sub = member.subscription;

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(member.memberId);
      setCopied(true);
      toast.success(`Copied Member ID ${member.memberId}`);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Couldn't copy Member ID");
    }
  };

  return (
    <section
      aria-label="Student profile header"
      className="stu-wallet-hero stu-card-wallet p-5 sm:p-6"
    >
      <div className="stu-wallet-glow" aria-hidden="true" />

      <div className="relative z-10 flex flex-col gap-4">
        <div className="flex items-start gap-4">
          {/* Profile photo with accessible enlarged preview OR crisp initials fallback */}
          <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full border-2 border-[#E4F2DF]/45 bg-[#1B5038] grid place-items-center font-display text-xl font-bold text-[#FAF8EF] sm:h-[72px] sm:w-[72px]">
            {member.photoUrl ? (
              <ImagePreview
                src={member.photoUrl}
                alt={member.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <span aria-hidden="true">{getInitials(member.name)}</span>
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <StudentStatusPill tone={statusMeta.tone} label={statusMeta.label} />
              {member.emailVerified && (
                <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#E4F2DF]">
                  <MailCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Verified</span>
                </span>
              )}
            </div>

            <h2 className="truncate font-display text-xl font-bold text-[#FAF8EF] sm:text-2xl leading-tight">
              {member.name}
            </h2>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#D3E2D6]">
              <button
                type="button"
                onClick={handleCopyId}
                aria-label={`Copy Member ID ${member.memberId}`}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-full border border-[#F5DF83]/40 bg-[#F5DF83]/15 px-3 py-1 font-display text-xs font-bold tracking-wide text-[#F5DF83] transition-colors hover:bg-[#F5DF83]/25"
              >
                <span>{member.memberId}</span>
                {copied ? (
                  <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
                ) : (
                  <Copy className="h-3 w-3 shrink-0" aria-hidden="true" />
                )}
              </button>
              <span aria-hidden="true">·</span>
              <span>{sub.planLabel}</span>
              {sub.dietType && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{sub.dietType}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Compact footer row: validity & quick pass action */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-3.5">
          <div className="text-xs text-[#D3E2D6]">
            {sub.endDate ? (
              <>
                Valid until{" "}
                <strong className="font-semibold text-[#FAF8EF]">{formatDate(sub.endDate)}</strong>
              </>
            ) : (
              "Membership details synced"
            )}
          </div>
          <button
            type="button"
            onClick={onOpenPass}
            className="stu-btn stu-btn-butter min-h-[40px] px-4 text-xs"
          >
            <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Open QR pass</span>
          </button>
        </div>
      </div>
    </section>
  );
}
