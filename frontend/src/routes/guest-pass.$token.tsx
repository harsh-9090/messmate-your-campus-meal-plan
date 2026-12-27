import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import QRCode from "qrcode";
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  Moon,
  ShieldCheck,
  Sun,
  Sunrise,
  User,
  XCircle,
} from "lucide-react";
import { guestPassesApi } from "@/lib/messmate/api";
import { formatDate, formatINR } from "@/lib/messmate/dateHelpers";
import { ThemeToggle } from "@/components/messmate/ThemeToggle";
import "@/components/student/student.css";

export const Route = createFileRoute("/guest-pass/$token")({
  head: () => ({
    meta: [
      { title: "Guest Pass - Mom's Kitchen" },
      { name: "description", content: "View and present your Mom's Kitchen guest dining pass." },
    ],
  }),
  component: GuestPassPage,
});

function MealIcon({ meal }: { meal: string }) {
  if (meal === "Breakfast")
    return <Sunrise className="h-4.5 w-4.5 text-[#123D29]" aria-hidden="true" />;
  if (meal === "Lunch") return <Sun className="h-4.5 w-4.5 text-[#123D29]" aria-hidden="true" />;
  return <Moon className="h-4.5 w-4.5 text-[#123D29]" aria-hidden="true" />;
}

function GuestPassPage() {
  const { token } = Route.useParams();
  const router = useRouter();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const {
    data: pass,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["public-guest-pass", token],
    queryFn: () => guestPassesApi.getPublicPass(token),
    retry: false,
    refetchInterval: (query) => {
      const data = query.state.data;
      // Auto-poll every 5s while pending so ticket activates immediately once approved at counter
      return data?.status === "pending_approval" ? 5000 : false;
    },
  });

  // Render exact guest QR payload with ISO 4-module quiet zone and H error correction
  useEffect(() => {
    if (!pass || pass.status !== "active" || !canvasRef.current) return;
    QRCode.toCanvas(canvasRef.current, pass.qr_token, {
      width: 248,
      margin: 4,
      color: { dark: "#123D29", light: "#FFFFFF" },
      errorCorrectionLevel: "H",
    }).catch((err) => {
      console.error("QR Code generation failed", err);
    });
  }, [pass]);

  const handleBack = () => {
    if (window.history.length > 1) {
      router.history.back();
    } else {
      router.navigate({ to: "/" });
    }
  };

  if (isLoading) {
    return (
      <div className="mk-guest-pass flex flex-col items-center justify-center p-6">
        <Loader2
          className="h-8 w-8 animate-spin text-[#123D29] dark:text-[#E4F2DF]"
          aria-hidden="true"
        />
        <p className="mt-3 text-sm font-medium text-muted-foreground">Loading guest pass…</p>
      </div>
    );
  }

  if (isError || !pass) {
    return (
      <div className="mk-guest-pass flex flex-col items-center justify-center p-4">
        <div className="stu-card w-full max-w-md rounded-3xl p-7 text-center space-y-5">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[#FCEAE7] text-[#9E3024]">
            <XCircle className="h-8 w-8" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl font-bold text-foreground">Invalid pass link</h1>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {error instanceof Error
                ? error.message
                : "This guest pass link is incorrect, expired, or does not exist."}
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
            <button type="button" onClick={() => refetch()} className="stu-btn stu-btn-secondary">
              Retry
            </button>
            <Link to="/login" className="stu-btn stu-btn-primary">
              Go to login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const statusMeta =
    pass.status === "active"
      ? { label: "Active", cls: "stu-pill--butter" }
      : pass.status === "pending_approval"
        ? { label: "Pending payment", cls: "stu-pill--butter" }
        : pass.status === "used"
          ? { label: "Used", cls: "stu-pill--neutral" }
          : { label: "Expired", cls: "stu-pill--expired" };

  return (
    <div className="mk-guest-pass flex flex-col justify-between">
      {/* Compact Branded Top Bar */}
      <header className="mx-auto flex w-full max-w-md items-center justify-between px-4 pt-5 pb-2">
        <button
          type="button"
          onClick={handleBack}
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card px-4 text-xs font-semibold text-foreground transition-colors hover:bg-secondary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back</span>
        </button>

        <div className="flex items-center gap-2">
          <img
            src="/apple-touch-icon.png"
            alt=""
            width={28}
            height={28}
            className="h-7 w-7 rounded-full border border-border object-cover"
          />
          <span className="font-display text-sm font-bold text-foreground">Mom&apos;s Kitchen</span>
        </div>

        <ThemeToggle transition="fade" />
      </header>

      {/* Main Wallet Ticket */}
      <main className="mx-auto flex w-full max-w-md flex-1 items-center justify-center p-4">
        <section className="stu-wallet-hero stu-card-wallet w-full" aria-label="Guest dining pass">
          <div className="stu-wallet-glow" aria-hidden="true" />
          <div className="stu-wallet-ring" aria-hidden="true" />

          {/* Header */}
          <div className="relative z-10 p-5 pb-4 text-center space-y-2">
            <span className={`stu-pill ${statusMeta.cls}`}>{statusMeta.label}</span>
            <h1 className="font-display text-2xl font-bold text-[#FAF8EF]">Guest dining pass</h1>
            <p className="text-xs text-[#D3E2D6]">
              Hosted by <span className="font-semibold text-[#FAF8EF]">{pass.host_name}</span>
            </p>
          </div>

          {/* Ticket Notch Divider */}
          <div className="stu-pass-divider" aria-hidden="true">
            <span className="stu-pass-notch stu-pass-notch--left" />
            <span className="stu-pass-dash" />
            <span className="stu-pass-notch stu-pass-notch--right" />
          </div>

          {/* QR Body */}
          <div className="relative z-10 space-y-4 p-4 pt-3 sm:p-5 sm:pt-3">
            <div className="rounded-[22px] bg-white p-4 text-[#123D29] shadow-sm flex flex-col items-center gap-3">
              <div
                className="grid place-items-center rounded-2xl border border-[#D8E4DA] bg-white p-2"
                style={{ width: "min(100%, 264px)", aspectRatio: "1 / 1" }}
              >
                {pass.status === "active" ? (
                  <canvas
                    ref={canvasRef}
                    width={248}
                    height={248}
                    aria-label="Guest pass QR code"
                    role="img"
                    style={{ width: "100%", height: "100%", display: "block" }}
                  />
                ) : pass.status === "pending_approval" ? (
                  <div className="flex flex-col items-center justify-center p-4 text-center">
                    <span className="mb-2.5 grid h-12 w-12 place-items-center rounded-full bg-[#FDF3D1] text-[#895600]">
                      <AlertTriangle className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <span className="font-display text-sm font-bold text-[#895600]">QR locked</span>
                    <span className="mt-1 text-xs leading-relaxed text-[#526557]">
                      Awaiting payment confirmation at the mess office. This page updates
                      automatically.
                    </span>
                  </div>
                ) : pass.status === "used" ? (
                  <div className="flex flex-col items-center justify-center p-4 text-center">
                    <span className="mb-2.5 grid h-12 w-12 place-items-center rounded-full bg-[#E6F4EC] text-[#1E6B42]">
                      <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <span className="font-display text-sm font-bold text-[#1E6B42]">
                      Already scanned
                    </span>
                    <span className="mt-1 text-xs text-[#526557]">Entered successfully</span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center p-4 text-center">
                    <span className="mb-2.5 grid h-12 w-12 place-items-center rounded-full bg-[#FCEAE7] text-[#9E3024]">
                      <XCircle className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <span className="font-display text-sm font-bold text-[#9E3024]">
                      Pass expired
                    </span>
                    <span className="mt-1 text-xs text-[#526557]">Pass date has elapsed</span>
                  </div>
                )}
              </div>

              {pass.status === "active" ? (
                <div className="inline-flex items-center gap-1.5 rounded-full border border-[#1E6B42]/24 bg-[#E6F4EC] px-3.5 py-1.5 text-xs font-semibold text-[#1E6B42]">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Approved · Show at scanner</span>
                </div>
              ) : pass.status === "pending_approval" ? (
                <div className="inline-flex items-center gap-1.5 rounded-full border border-[#895600]/25 bg-[#FDF3D1] px-3.5 py-1.5 text-xs font-semibold text-[#895600]">
                  <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{formatINR(pass.price)} due at mess office</span>
                </div>
              ) : (
                <div className="inline-flex items-center gap-1.5 rounded-full border border-[#D8E4DA] bg-[#EDF3ED] px-3.5 py-1.5 text-xs font-semibold text-[#526557]">
                  <span>Inactive ticket</span>
                </div>
              )}
            </div>

            {/* Ticket Details */}
            <dl className="space-y-2.5 rounded-2xl border border-white/14 bg-white/[0.06] p-4 text-xs text-[#FAF8EF]">
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-2 text-[#D3E2D6]">
                  <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#E4F2DF]">
                    <User className="h-4 w-4 text-[#123D29]" aria-hidden="true" />
                  </span>
                  <span>Guest</span>
                </dt>
                <dd className="truncate font-display text-sm font-bold">{pass.guest_name}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-2 text-[#D3E2D6]">
                  <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#E4F2DF]">
                    <Calendar className="h-4 w-4 text-[#123D29]" aria-hidden="true" />
                  </span>
                  <span>Date</span>
                </dt>
                <dd className="font-display text-sm font-bold">{formatDate(pass.date)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-2 text-[#D3E2D6]">
                  <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#E4F2DF]">
                    <MealIcon meal={pass.meal} />
                  </span>
                  <span>Meal</span>
                </dt>
                <dd className="font-display text-sm font-bold">
                  {pass.meal} · {formatINR(pass.price)}
                </dd>
              </div>
            </dl>
          </div>
        </section>
      </main>

      <footer className="mx-auto w-full max-w-md py-5 text-center text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
        Mom&apos;s Kitchen · Campus Dining
      </footer>
    </div>
  );
}
