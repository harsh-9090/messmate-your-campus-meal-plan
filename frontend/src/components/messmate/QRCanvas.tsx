import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import QRCode from "qrcode";
import { qrApi } from "@/lib/messmate/api";
import { useAuth } from "@/lib/messmate/auth";
import { todayISO } from "@/lib/messmate/dateHelpers";
import type { MealWindow } from "@/lib/messmate/types";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Loader2, Maximize2, ShieldCheck, WifiOff } from "lucide-react";

interface Props {
  meals?: string[];
  size?: number;
  windows?: MealWindow[];
  allowFullscreen?: boolean;
  memberName?: string;
  memberId?: string;
  planLabel?: string;
}

function minuteOfDay(time: string): number {
  if (!/^([01]?\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(time)) return NaN;
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

function getISTMinute(): number {
  try {
    const formatted = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      hourCycle: "h23",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date());
    return minuteOfDay(formatted);
  } catch {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  }
}

const getAutoSelectedMeal = (allowedMeals: string[], windows?: MealWindow[]): string => {
  if (windows && windows.length > 0) {
    const cur = getISTMinute();
    const active = windows.find(
      (w) =>
        allowedMeals.includes(w.meal) &&
        cur >= minuteOfDay(w.startTime) &&
        cur <= minuteOfDay(w.endTime),
    );
    if (active) return active.meal;
    const upcoming = windows
      .filter((w) => allowedMeals.includes(w.meal) && minuteOfDay(w.startTime) > cur)
      .sort((a, b) => minuteOfDay(a.startTime) - minuteOfDay(b.startTime))[0];
    if (upcoming) return upcoming.meal;
  }

  const hours = new Date().getHours();
  let preferred = "";
  if (hours >= 5 && hours < 11.5) preferred = "Breakfast";
  else if (hours >= 11.5 && hours < 16.5) preferred = "Lunch";
  else if (hours >= 16.5 && hours < 23) preferred = "Dinner";

  if (preferred && allowedMeals.includes(preferred)) {
    return preferred;
  }
  return allowedMeals[0] || "Breakfast";
};

interface QRTokenData {
  tokens?: Record<string, string>;
  blockedMeals?: string[];
  skippedMeals?: string[];
  holidayReason?: string;
  date?: string;
}

interface QRApiError {
  status?: number;
  message?: string;
  details?: { reason?: string };
}

const getCachedQRTokens = (userId: string): QRTokenData | null => {
  if (!userId) return null;
  try {
    const cached = localStorage.getItem(`messmate:today:qr_tokens:${userId}`);
    if (!cached) return null;
    const { date, data } = JSON.parse(cached);
    const todayStr = todayISO();
    if (date === todayStr) {
      return data;
    }
  } catch (e) {
    console.error("Failed to read cached QR tokens", e);
  }
  return null;
};

export function QRCanvas({
  meals = ["Breakfast", "Lunch", "Dinner"],
  size = 220,
  windows,
  allowFullscreen = false,
  memberName,
  memberId,
  planLabel,
}: Props) {
  const authUser = useAuth((s) => s.user);
  const userId = authUser?.id || "";
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fullscreenCanvasRef = useRef<HTMLCanvasElement>(null);
  const qc = useQueryClient();

  const [selectedMeal, setSelectedMeal] = useState(() => getAutoSelectedMeal(meals, windows));
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Keep selected meal valid if the plan's meals change
  useEffect(() => {
    if (meals.length > 0 && !meals.includes(selectedMeal)) {
      setSelectedMeal(getAutoSelectedMeal(meals, windows));
    }
  }, [meals, selectedMeal, windows]);

  const { data, error, isError, isLoading } = useQuery<QRTokenData, QRApiError>({
    queryKey: ["qr-token-daily", userId],
    queryFn: async () => {
      try {
        const res = await qrApi.token();
        const todayStr = todayISO();
        if (userId) {
          localStorage.setItem(
            `messmate:today:qr_tokens:${userId}`,
            JSON.stringify({
              date: todayStr,
              data: res,
            }),
          );
        }
        return res;
      } catch (err: unknown) {
        const apiErr = err as QRApiError;
        if (apiErr?.status === 403) {
          throw err;
        }
        const cached = getCachedQRTokens(userId);
        if (cached) {
          console.warn("Network failed. Using cached offline QR passes.");
          return cached;
        }
        throw err;
      }
    },
    initialData: () => getCachedQRTokens(userId) || undefined,
    refetchOnWindowFocus: false,
    staleTime: 1000 * 60 * 60 * 6, // 6 hours local cache since date is static
    retry: 1,
    enabled: !!userId,
  });

  const selectedToken = data?.tokens?.[selectedMeal];

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState !== "visible") return;
      const todayStr = todayISO();
      if (data?.date && data.date !== todayStr) {
        setSelectedMeal(getAutoSelectedMeal(meals, windows));
        qc.invalidateQueries({ queryKey: ["qr-token-daily", userId] });
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [data?.date, meals, qc, userId, windows]);

  // Render crisp, high-contrast QR with full 4-module quiet zone (ISO/IEC 18004)
  useEffect(() => {
    if (!selectedToken || !canvasRef.current) return;
    QRCode.toCanvas(canvasRef.current, selectedToken, {
      width: size,
      margin: 4,
      color: { dark: "#123D29", light: "#FFFFFF" },
      errorCorrectionLevel: "M",
    }).catch(() => {});
  }, [selectedToken, size]);

  // Render unobstructed full-screen QR when expanded
  useEffect(() => {
    if (!fullscreenOpen || !selectedToken) return;
    const id = requestAnimationFrame(() => {
      if (!fullscreenCanvasRef.current) return;
      QRCode.toCanvas(fullscreenCanvasRef.current, selectedToken, {
        width: 300,
        margin: 4,
        color: { dark: "#123D29", light: "#FFFFFF" },
        errorCorrectionLevel: "M",
      }).catch(() => {});
    });
    return () => cancelAnimationFrame(id);
  }, [fullscreenOpen, selectedToken]);

  const canExpand = Boolean(
    allowFullscreen &&
    !isLoading &&
    !isError &&
    !data?.blockedMeals?.includes(selectedMeal) &&
    !data?.skippedMeals?.includes(selectedMeal) &&
    selectedToken,
  );

  return (
    <div className="flex w-full flex-col items-center justify-center gap-4">
      {/* Accessible Meal Segmented Control */}
      <div
        role="tablist"
        aria-label="Select meal pass"
        className="inline-flex max-w-full flex-wrap justify-center gap-1 rounded-full border border-[#D8E4DA] bg-[#EDF3ED] p-1"
      >
        {meals.map((m) => {
          const isActive = selectedMeal === m;
          const isBlocked = data?.blockedMeals?.includes(m);
          const isSkipped = data?.skippedMeals?.includes(m);
          return (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setSelectedMeal(m)}
              className={`min-h-[40px] cursor-pointer rounded-full px-4 text-xs font-semibold tracking-wide transition-colors ${
                isActive
                  ? "bg-[#123D29] text-white"
                  : "text-[#526557] hover:bg-white/70 hover:text-[#123D29]"
              }`}
            >
              <span>{m}</span>
              {(isBlocked || isSkipped) && (
                <span className="sr-only">{isBlocked ? " (closed)" : " (skipped)"}</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Pure White Unobstructed QR Surface (always crisp in Light & Dark Mode) */}
      <div
        className="grid place-items-center rounded-2xl border border-[#D8E4DA] bg-white p-2"
        style={{
          width: `min(100%, ${size + 16}px)`,
          aspectRatio: "1 / 1",
        }}
      >
        {isLoading ? (
          <div className="grid h-full w-full place-items-center text-[#526557]">
            <Loader2 className="h-7 w-7 animate-spin" aria-label="Loading QR code" />
          </div>
        ) : isError ? (
          <div className="grid h-full w-full place-items-center px-4 text-center text-xs font-semibold text-[#9E3024]">
            {error?.status === 403 && error?.message === "MESS_CLOSED"
              ? error?.details?.reason || "Mess is closed today"
              : "QR unavailable — check connection"}
          </div>
        ) : data?.blockedMeals?.includes(selectedMeal) ? (
          <div className="grid h-full w-full place-items-center px-4 text-center text-xs font-semibold text-[#9E3024]">
            <div>
              <div>{selectedMeal} is closed today</div>
              <span className="mt-1 block text-[11px] font-medium text-[#526557]">
                ({data?.holidayReason || "Holiday"})
              </span>
            </div>
          </div>
        ) : data?.skippedMeals?.includes(selectedMeal) ? (
          <div className="grid h-full w-full place-items-center px-4 text-center text-xs font-semibold text-[#895600]">
            <div>
              <div>You skipped {selectedMeal} today</div>
              <span className="mt-1 block text-[11px] font-medium text-[#526557]">
                Opted out of this meal
              </span>
            </div>
          </div>
        ) : !selectedToken ? (
          <div className="grid h-full w-full place-items-center px-4 text-center text-xs font-medium text-[#526557]">
            No active pass for {selectedMeal}
          </div>
        ) : (
          <canvas
            ref={canvasRef}
            width={size}
            height={size}
            aria-label={`${selectedMeal} QR meal pass`}
            role="img"
            style={{ width: "100%", height: "100%", display: "block" }}
          />
        )}
      </div>

      {/* Focused Fullscreen Action */}
      {canExpand && (
        <button
          type="button"
          onClick={() => setFullscreenOpen(true)}
          className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-full border border-[#D8E4DA] bg-[#FAF8EF] px-4 text-xs font-semibold text-[#123D29] transition-colors hover:bg-[#E4F2DF]"
        >
          <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Full-screen QR</span>
        </button>
      )}

      {/* Calm Status Indicator (no distracting animation near scanner camera) */}
      {!isOnline ? (
        <div
          role="status"
          className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#895600]/25 bg-[#FDF3D1] px-3.5 py-1.5 text-xs font-semibold text-[#895600]"
        >
          <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Offline · Showing cached pass</span>
        </div>
      ) : (
        <div className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#1E6B42]/24 bg-[#E6F4EC] px-3.5 py-1.5 text-xs font-semibold text-[#1E6B42]">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Today&apos;s {selectedMeal} Pass · Ready to scan</span>
        </div>
      )}

      {/* Distraction-free Full-Screen QR Modal */}
      {allowFullscreen && (
        <Dialog open={fullscreenOpen} onOpenChange={setFullscreenOpen}>
          <DialogContent className="w-[94vw] max-w-sm rounded-3xl border border-[#D8E4DA] bg-white p-5 text-[#123D29] sm:p-6">
            <DialogHeader className="text-center sm:text-center">
              <DialogTitle className="font-display text-lg font-bold text-[#123D29]">
                {selectedMeal} QR Pass
              </DialogTitle>
              <DialogDescription className="text-xs text-[#526557]">
                {memberName ? `${memberName}` : "Mom's Kitchen"}
                {memberId ? ` · ${memberId}` : ""}
                {planLabel ? ` · ${planLabel}` : ""}
              </DialogDescription>
            </DialogHeader>

            <div className="mx-auto grid w-full max-w-[300px] place-items-center bg-white py-2">
              <canvas
                ref={fullscreenCanvasRef}
                width={300}
                height={300}
                aria-label={`Full-screen ${selectedMeal} QR meal pass`}
                role="img"
                style={{ width: "100%", height: "auto", aspectRatio: "1 / 1", display: "block" }}
              />
            </div>

            <p className="text-center text-xs text-[#526557]">
              Hold your phone steady at the counter scanner. Turn screen brightness up if needed.
            </p>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
