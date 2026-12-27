import {
  BadgeCheck,
  Cake,
  CalendarDays,
  GraduationCap,
  IdCard,
  Lock,
  Mail,
  Phone,
  User,
} from "lucide-react";
import { formatDate } from "@/lib/messmate/dateHelpers";
import type { BrandConfig, Member } from "@/lib/messmate/types";
import { StudentCard, StudentStatusPill } from "../StudentPrimitives";

interface PersonalInfoSectionProps {
  member: Member;
  brandConfig: BrandConfig | undefined;
}

function safeFormatDob(dob: string | undefined): string | null {
  if (!dob) return null;
  try {
    return formatDate(dob);
  } catch {
    return dob;
  }
}

export function PersonalInfoSection({ member, brandConfig }: PersonalInfoSectionProps) {
  const dobLabel = safeFormatDob(member.dob);
  const cleanPhone = brandConfig?.contactNumber?.trim();
  const telHref = cleanPhone ? `tel:${cleanPhone.replace(/[^\d+]/g, "")}` : null;

  return (
    <StudentCard className="space-y-5 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-bold text-foreground">Personal information</h2>
          <p className="text-xs text-muted-foreground">
            Details linked to your Mom&apos;s Kitchen dining pass.
          </p>
        </div>
        <span className="stu-pill stu-pill--neutral">
          <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Verified &amp; read-only</span>
        </span>
      </div>

      {/* Group 1: Identity & Contact */}
      <div className="space-y-2">
        <h3 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          Identity &amp; contact
        </h3>
        <dl className="divide-y divide-border rounded-2xl border border-border bg-background/60 px-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 py-3">
            <dt className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <User className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Full name</span>
            </dt>
            <dd className="text-sm font-semibold text-foreground">{member.name}</dd>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 py-3">
            <dt className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <IdCard className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Member ID</span>
            </dt>
            <dd className="font-display text-sm font-bold tracking-wide text-foreground">
              {member.memberId}
            </dd>
          </div>

          <div className="flex flex-col items-start gap-1 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
            <dt className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Email address</span>
            </dt>
            <dd className="flex flex-wrap items-center gap-2 sm:justify-end">
              <span className="break-all text-sm font-semibold text-foreground">
                {member.email}
              </span>
              {member.emailVerified && (
                <StudentStatusPill
                  tone="active"
                  label="Verified"
                  className="text-[10px] px-2 py-0.5"
                />
              )}
            </dd>
          </div>

          {member.mobile && (
            <div className="flex flex-wrap items-center justify-between gap-2 py-3">
              <dt className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Mobile number</span>
              </dt>
              <dd className="text-sm font-semibold text-foreground">{member.mobile}</dd>
            </div>
          )}
        </dl>
      </div>

      {/* Group 2: Student Details */}
      <div className="space-y-2">
        <h3 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          Student details
        </h3>
        <dl className="divide-y divide-border rounded-2xl border border-border bg-background/60 px-3.5">
          {member.college && (
            <div className="flex flex-wrap items-center justify-between gap-2 py-3">
              <dt className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <GraduationCap className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>College</span>
              </dt>
              <dd className="text-right text-sm font-semibold text-foreground">{member.college}</dd>
            </div>
          )}

          {dobLabel && (
            <div className="flex flex-wrap items-center justify-between gap-2 py-3">
              <dt className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <Cake className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Date of birth</span>
              </dt>
              <dd className="text-sm font-semibold text-foreground">{dobLabel}</dd>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 py-3">
            <dt className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Member since</span>
            </dt>
            <dd className="text-sm font-semibold text-foreground">
              {formatDate(member.createdAt)}
            </dd>
          </div>
        </dl>
      </div>

      {/* Honest Editing Boundary */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-secondary/45 p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5 min-w-0">
          <BadgeCheck
            className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#123D29] dark:text-[#E4F2DF]"
            aria-hidden="true"
          />
          <p className="text-xs leading-relaxed text-muted-foreground">
            Profile details and photos are verified by the mess office to keep your dining pass
            secure. Contact the office to request a correction.
          </p>
        </div>
        {telHref && (
          <a
            href={telHref}
            className="stu-btn stu-btn-secondary min-h-[40px] shrink-0 px-4 text-xs"
          >
            <Phone className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Request update</span>
          </a>
        )}
      </div>
    </StudentCard>
  );
}
