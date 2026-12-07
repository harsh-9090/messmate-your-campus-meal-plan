import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import QRCode from "qrcode";
import { qrApi } from "@/lib/messmate/api";
import { useAuth } from "@/lib/messmate/auth";
import { todayISO } from "@/lib/messmate/dateHelpers";
import { Loader2, ShieldCheck } from "lucide-react";

interface Props {
  meals?: string[];
  size?: number;
}

const getAutoSelectedMeal = (allowedMeals: string[]): string => {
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

const getCachedQRTokens = (userId: string) => {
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

export function QRCanvas({ meals = ["Breakfast", "Lunch", "Dinner"], size = 200 }: Props) {
  const authUser = useAuth((s) => s.user);
  const userId = authUser?.id || "";
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const qc = useQueryClient();

  // Dynamically auto-select current active meal type
  const [selectedMeal, setSelectedMeal] = useState(() => getAutoSelectedMeal(meals));
  const [isOnline, setIsOnline] = useState(() => typeof navigator !== "undefined" ? navigator.onLine : true);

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

  const { data, error, isError, isLoading } = useQuery<any, any>({
    queryKey: ["qr-token-daily", userId],
    queryFn: async () => {
      try {
        const res = await qrApi.token();
        const todayStr = todayISO();
        if (userId) {
          localStorage.setItem(`messmate:today:qr_tokens:${userId}`, JSON.stringify({
            date: todayStr,
            data: res
          }));
        }
        return res;
      } catch (err: any) {
        if (err?.status === 403) {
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
        setSelectedMeal(getAutoSelectedMeal(meals));
        qc.invalidateQueries({ queryKey: ["qr-token-daily", userId] });
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [data?.date, meals, qc, userId]);

  useEffect(() => {
    if (!selectedToken || !canvasRef.current) return;
    QRCode.toCanvas(canvasRef.current, selectedToken, {
      width: size,
      margin: 1,
      color: { dark: "#1e1b4b", light: "#ffffff" },
      errorCorrectionLevel: "M",
    }).catch(() => {});
  }, [selectedToken, size]);

  return (
    <div className="flex flex-col items-center justify-center space-y-5 w-full">
      {/* Premium Segmented Controls / Pills */}
      <div className="inline-flex rounded-full bg-slate-100 dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-800">
        {meals.map((m) => {
          const isActive = selectedMeal === m;
          return (
            <button
              key={m}
              onClick={() => setSelectedMeal(m)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold tracking-wide transition-all duration-300 cursor-pointer ${
                isActive
                  ? "bg-primary text-primary-foreground shadow-sm scale-105"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {m}
            </button>
          );
        })}
      </div>

      {/* QR Canvas Card */}
      <div
        className="rounded-2xl bg-white p-3 shadow-glow"
        style={{ width: size + 24, height: size + 24 }}
      >
        {isLoading ? (
          <div className="grid h-full w-full place-items-center text-slate-400">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
        ) : isError ? (
          <div className="grid h-full w-full place-items-center px-4 text-center text-xs font-semibold text-destructive">
            {error?.status === 403 && error?.message === "MESS_CLOSED"
              ? error?.details?.reason || "Mess is closed today"
              : "QR unavailable - check connection"}
          </div>
        ) : data?.blockedMeals?.includes(selectedMeal) ? (
          <div className="grid h-full w-full place-items-center px-4 text-center text-xs font-semibold text-destructive">
            {selectedMeal} is closed today<br />
            <span className="text-[10px] text-muted-foreground mt-1 block">({data?.holidayReason || "Holiday"})</span>
          </div>
        ) : data?.skippedMeals?.includes(selectedMeal) ? (
          <div className="grid h-full w-full place-items-center px-4 text-center text-xs font-semibold text-amber-600">
            You skipped {selectedMeal} today<br />
            <span className="text-[10px] text-muted-foreground mt-1 block">Opted out of this meal</span>
          </div>
        ) : !selectedToken ? (
          <div className="grid h-full w-full place-items-center px-4 text-center text-xs font-medium text-muted-foreground">
            No active pass for {selectedMeal}
          </div>
        ) : (
          <canvas ref={canvasRef} width={size} height={size} />
        )}
      </div>


      {/* Verified Secure Footer Badge / Offline Alert */}
      {!isOnline ? (
        <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/40 px-3 py-1 rounded-full animate-pulse">
          <span>Running Offline · Showing Cached Pass</span>
        </div>
      ) : (
        <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-success bg-success/5 border border-success/15 px-3.5 py-1.5 rounded-full">
          <span className="relative flex h-2 w-2 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-success opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-success"></span>
          </span>
          <ShieldCheck className="h-3.5 w-3.5 text-success" />
          <span>Today's Pass · Secure Static QR</span>
        </div>
      )}
    </div>
  );
}
