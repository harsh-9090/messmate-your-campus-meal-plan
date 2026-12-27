import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Bell,
  BellOff,
  ChevronRight,
  Clock3,
  CreditCard,
  ExternalLink,
  FileText,
  KeyRound,
  Loader2,
  LogOut,
  MapPin,
  Palette,
  Phone,
  Receipt,
  Shield,
} from "lucide-react";
import { toast } from "sonner";
import { ThemeToggle } from "@/components/messmate/ThemeToggle";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { pushApi } from "@/lib/messmate/api";
import { formatDate, formatINR } from "@/lib/messmate/dateHelpers";
import type { BrandConfig, Subscription } from "@/lib/messmate/types";
import { StudentCard } from "../StudentPrimitives";

interface AccountSettingsSectionProps {
  sub: Subscription;
  brandConfig: BrandConfig | undefined;
  onOpenRenewal: () => void;
  onSignOut: () => Promise<void>;
}

type PushState = "unsupported" | "default" | "granted" | "denied";

function getSafeExternalUrl(raw: string | undefined): string | null {
  const val = raw?.trim();
  if (!val) return null;
  try {
    const parsed = new URL(val);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function AccountSettingsSection({
  sub,
  brandConfig,
  onOpenRenewal,
  onSignOut,
}: AccountSettingsSectionProps) {
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushState, setPushState] = useState<PushState>("unsupported");
  const [isSubscribed, setIsSubscribed] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (
      !("Notification" in window) ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window)
    ) {
      setPushState("unsupported");
      return;
    }
    setPushState(Notification.permission);
    navigator.serviceWorker
      .getRegistration()
      .then((reg) => reg?.pushManager?.getSubscription())
      .then((existing) => setIsSubscribed(Boolean(existing)))
      .catch(() => setIsSubscribed(false));
  }, []);

  const handleTogglePush = async () => {
    if (pushBusy || pushState === "unsupported" || pushState === "denied") return;
    setPushBusy(true);
    try {
      if (isSubscribed) {
        const reg = await navigator.serviceWorker.getRegistration();
        const existing = await reg?.pushManager?.getSubscription();
        if (existing) {
          await pushApi.unsubscribe(existing.endpoint).catch(() => {});
          await existing.unsubscribe();
        }
        setIsSubscribed(false);
        toast.success("Push alerts turned off");
      } else {
        const { checkAndRegisterPush } = await import("@/lib/messmate/pushHelper");
        await checkAndRegisterPush();
        const perm = Notification.permission;
        setPushState(perm);
        if (perm === "granted") {
          setIsSubscribed(true);
          toast.success("Push alerts enabled");
        } else if (perm === "denied") {
          toast.error("Notifications blocked. Enable them in your browser settings.");
        }
      }
    } catch {
      toast.error("Couldn't update notification settings.");
    } finally {
      setPushBusy(false);
    }
  };

  const cleanPhone = brandConfig?.contactNumber?.trim();
  const telHref = cleanPhone ? `tel:${cleanPhone.replace(/[^\d+]/g, "")}` : null;
  const igUrl = getSafeExternalUrl(brandConfig?.instagramUrl);
  const fbUrl = getSafeExternalUrl(brandConfig?.facebookUrl);

  const pushSummary =
    pushState === "unsupported"
      ? "Not supported on this browser"
      : pushState === "denied"
        ? "Blocked in browser settings"
        : isSubscribed
          ? "Alerts enabled"
          : "Get meal & kitchen updates";

  return (
    <StudentCard className="space-y-5 p-5">
      <div>
        <h2 className="font-display text-lg font-bold text-foreground">Account settings</h2>
        <p className="text-xs text-muted-foreground">
          Manage your security, preferences, support, and session.
        </p>
      </div>

      {/* Group 1: Preferences */}
      <div className="space-y-2">
        <h3 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          Preferences
        </h3>
        <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-background/60">
          <div className="flex items-center justify-between gap-3 px-4 py-2.5">
            <div className="flex items-center gap-3 min-w-0">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-secondary text-[#123D29] dark:text-[#E4F2DF]">
                <Palette className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-foreground">Appearance</div>
                <div className="text-xs text-muted-foreground">Light or dark theme</div>
              </div>
            </div>
            <ThemeToggle transition="fade" />
          </div>

          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-secondary text-[#123D29] dark:text-[#E4F2DF]">
                {isSubscribed ? (
                  <Bell className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <BellOff className="h-4 w-4" aria-hidden="true" />
                )}
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-foreground">Push notifications</div>
                <div className="text-xs text-muted-foreground">{pushSummary}</div>
              </div>
            </div>
            {pushState !== "unsupported" && pushState !== "denied" && (
              <button
                type="button"
                disabled={pushBusy}
                onClick={handleTogglePush}
                className={
                  isSubscribed
                    ? "stu-btn stu-btn-secondary min-h-[40px] shrink-0 px-3.5 text-xs"
                    : "stu-btn stu-btn-primary min-h-[40px] shrink-0 px-3.5 text-xs"
                }
              >
                {pushBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                <span>{isSubscribed ? "Turn off" : "Enable"}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Group 2: Security & Billing */}
      <div className="space-y-2">
        <h3 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          Security &amp; billing
        </h3>
        <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-background/60">
          <Link
            to="/forgot-password"
            className="flex min-h-[60px] items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-secondary/50"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-secondary text-[#123D29] dark:text-[#E4F2DF]">
                <KeyRound className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-foreground">Change password</div>
                <div className="text-xs text-muted-foreground">Send a reset link to your email</div>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </Link>

          <button
            type="button"
            onClick={onOpenRenewal}
            className="flex min-h-[60px] w-full cursor-pointer items-center justify-between gap-3 border-0 bg-transparent px-4 py-3 text-left transition-colors hover:bg-secondary/50"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-secondary text-[#123D29] dark:text-[#E4F2DF]">
                <CreditCard className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-foreground">
                  Membership &amp; renewal
                </div>
                <div className="text-xs text-muted-foreground">
                  {sub.planLabel} · Valid until {formatDate(sub.endDate)}
                </div>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </button>

          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-secondary text-[#123D29] dark:text-[#E4F2DF]">
                <Receipt className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-foreground">Payments &amp; receipts</div>
                <div className="text-xs text-muted-foreground">
                  {sub.dueAmount > 0
                    ? `Current due: ${formatINR(sub.dueAmount)} · Receipts kept at office`
                    : "Current cycle paid · Past invoices kept at office"}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Group 3: Help, Support & Policies */}
      <div className="space-y-2">
        <h3 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          Help &amp; policies
        </h3>
        <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-background/60">
          {telHref && (
            <a
              href={telHref}
              className="flex min-h-[56px] items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-secondary/50"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-secondary text-[#123D29] dark:text-[#E4F2DF]">
                  <Phone className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-foreground">Call mess office</div>
                  <div className="text-xs text-muted-foreground">{cleanPhone}</div>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            </a>
          )}

          {brandConfig?.openingHours && (
            <div className="flex items-center gap-3 px-4 py-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-secondary text-[#123D29] dark:text-[#E4F2DF]">
                <Clock3 className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-foreground">Opening hours</div>
                <div className="text-xs text-muted-foreground">{brandConfig.openingHours}</div>
              </div>
            </div>
          )}

          {brandConfig?.address && (
            <div className="flex items-center gap-3 px-4 py-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-secondary text-[#123D29] dark:text-[#E4F2DF]">
                <MapPin className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-foreground">Kitchen location</div>
                <div className="text-xs text-muted-foreground">{brandConfig.address}</div>
              </div>
            </div>
          )}

          {(igUrl || fbUrl) && (
            <div className="flex flex-wrap items-center gap-2 px-4 py-3">
              {igUrl && (
                <a
                  href={igUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="stu-btn stu-btn-secondary min-h-[38px] px-3.5 text-xs"
                >
                  <span>Instagram</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
              {fbUrl && (
                <a
                  href={fbUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="stu-btn stu-btn-secondary min-h-[38px] px-3.5 text-xs"
                >
                  <span>Facebook</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
            </div>
          )}

          <Link
            to="/privacy"
            className="flex min-h-[50px] items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-secondary/50"
          >
            <div className="flex items-center gap-3 text-sm font-medium text-foreground">
              <Shield className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <span>Privacy policy</span>
            </div>
            <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          </Link>
          <Link
            to="/terms"
            className="flex min-h-[50px] items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-secondary/50"
          >
            <div className="flex items-center gap-3 text-sm font-medium text-foreground">
              <FileText className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <span>Terms of service</span>
            </div>
            <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          </Link>
          <Link
            to="/refunds"
            className="flex min-h-[50px] items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-secondary/50"
          >
            <div className="flex items-center gap-3 text-sm font-medium text-foreground">
              <Receipt className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <span>Refund policy</span>
            </div>
            <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Sign Out with Confirmation */}
      <button
        type="button"
        onClick={() => setConfirmSignOut(true)}
        className="stu-btn stu-btn-secondary w-full text-destructive hover:text-destructive"
      >
        <LogOut className="h-4 w-4" aria-hidden="true" />
        <span>Sign out</span>
      </button>

      <Dialog open={confirmSignOut} onOpenChange={(open) => !signingOut && setConfirmSignOut(open)}>
        <DialogContent className="w-[92vw] max-w-sm rounded-3xl p-6">
          <DialogHeader className="space-y-1.5">
            <DialogTitle className="font-display text-lg font-bold">Sign out?</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
              You&apos;ll need to sign in again with your Member ID or email to view your QR pass.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={signingOut}
              onClick={() => setConfirmSignOut(false)}
              className="stu-btn stu-btn-secondary w-full sm:w-auto"
            >
              Stay signed in
            </button>
            <button
              type="button"
              disabled={signingOut}
              onClick={async () => {
                setSigningOut(true);
                try {
                  await onSignOut();
                } finally {
                  setSigningOut(false);
                  setConfirmSignOut(false);
                }
              }}
              className="stu-btn w-full bg-[#9E3024] text-white hover:bg-[#82271d] sm:w-auto"
            >
              {signingOut && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>Sign out</span>
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </StudentCard>
  );
}
