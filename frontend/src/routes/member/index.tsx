import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState, useMemo, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/messmate/auth";
import { membersApi, scanApi, configApi, menusApi, authApi, notificationsApi, skipsApi, ratingsApi, guestPassesApi, renewalsApi } from "@/lib/messmate/api";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { QRCanvas } from "@/components/messmate/QRCanvas";
import { SubscriptionBar } from "@/components/messmate/SubscriptionBar";
import { MealChip } from "@/components/messmate/MealChip";
import { PlanBadge } from "@/components/messmate/PlanBadge";
import { toast } from "sonner";
import {
  CalendarDays,
  Coffee,
  CheckCircle2,
  Lock,
  ChevronRight,
  TrendingUp,
  MapPin,
  Clock,
  History,
  Info,
  LogOut,
  Bell,
  Sun,
  Moon,
  Star,
  Award,
  Sparkles,
  QrCode,
  Calendar,
  AlertCircle,
  FileBarChart2,
  MoreVertical,
  Activity,
  Flame,
  Droplet,
  Smartphone,
  ShieldCheck,
  Check,
  AlertTriangle,
  UtensilsCrossed,
  CreditCard,
  Mail,
  ArrowRight,
  Loader2,
  TrendingDown,
  ChevronDown,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ImagePreview } from "@/components/messmate/ImagePreview";
import {
  daysRemaining,
  formatINR,
  formatTimestamp,
  isWithinWindow,
  formatTime12h,
  todayISO,
  addDaysISO,
  formatDate,
} from "@/lib/messmate/dateHelpers";
import { MEALS } from "@/lib/messmate/constants";
import type { Meal, DashboardNotification, UnratedMeal, GuestPass } from "@/lib/messmate/types";
import { ThemeToggle } from "@/components/messmate/ThemeToggle";
import { GhostLoader } from "@/components/messmate/GhostLoader";
import confetti from "canvas-confetti";

const formatHolidayDate = (n: DashboardNotification) => {
  try {
    const dateStr = n.holidayDate || "";
    
    // Calculate which meals are blocked
    const blockedList: string[] = [];
    if (n.blockBreakfast) blockedList.push("Breakfast");
    if (n.blockLunch) blockedList.push("Lunch");
    if (n.blockDinner) blockedList.push("Dinner");

    let mealSuffix = "";
    if (blockedList.length === 3) {
      mealSuffix = "";
    } else if (blockedList.length > 0) {
      mealSuffix = ` (${blockedList.join(", ")})`;
    } else {
      return "Mess is Open (No meals blocked)";
    }

    if (dateStr === todayISO()) {
      return `Mess is Closed Today${mealSuffix}`;
    }
    const [year, month, day] = dateStr.split("-").map(Number);
    const date = new Date(year, month - 1, day);
    const dayNum = date.getDate();
    const monthName = date.toLocaleString("en-IN", { month: "long" });

    let suffix = "th";
    if (dayNum === 1 || dayNum === 21 || dayNum === 31) suffix = "st";
    else if (dayNum === 2 || dayNum === 22) suffix = "nd";
    else if (dayNum === 3 || dayNum === 23) suffix = "rd";

    return `Mess is Closed on ${dayNum}${suffix} of ${monthName}${mealSuffix}`;
  } catch (e) {
    return `Mess is Closed: ${n.holidayDate}`;
  }
};

export const Route = createFileRoute("/member/")({
  head: () => ({
    meta: [
      { title: "My Meals - Mom's Kitchen" },
      {
        name: "description",
        content: "Your dynamic QR code, today's meal status, and 30-day plan progress.",
      },
    ],
  }),
  component: MemberPortal,
});

interface FeedbackWidgetProps {
  memberId: string;
  unratedMeals: UnratedMeal[];
  onSubmit: (data: {
    date: string;
    meal: Meal;
    ratings: Array<{ dish_name: string; rating: number }>;
    comments?: string;
    is_anonymous: boolean;
  }) => void;
  isSubmitting: boolean;
}

function FeedbackWidget({ memberId, unratedMeals, onSubmit, isSubmitting }: FeedbackWidgetProps) {
  const [dismissedKeys, setDismissedKeys] = useState<string[]>([]);
  const [isExpanded, setIsExpanded] = useState(false);

  const activeMeals = useMemo(() => {
    return unratedMeals.filter((m) => {
      const key = `${m.date}:${m.meal}`;
      if (dismissedKeys.includes(key)) return false;
      if (typeof window !== "undefined") {
        const saved = localStorage.getItem(`messmate:dismissed-feedback:${memberId}:${m.date}:${m.meal}`);
        return !saved;
      }
      return true;
    });
  }, [unratedMeals, dismissedKeys, memberId]);

  const current = activeMeals[0];
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [comments, setComments] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(false);

  useEffect(() => {
    if (!current) return;
    const initial: Record<string, number> = {};
    current.items.forEach((item) => {
      initial[item] = 5;
    });
    setRatings(initial);
    setComments("");
    setIsAnonymous(false);
  }, [current]);

  if (activeMeals.length === 0) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ratingsPayload = Object.entries(ratings).map(([dish_name, rating]) => ({
      dish_name,
      rating,
    }));
    onSubmit({
      date: current.date,
      meal: current.meal,
      ratings: ratingsPayload,
      comments,
      is_anonymous: isAnonymous,
    });
  };

  const handleSkip = () => {
    const key = `${current.date}:${current.meal}`;
    if (typeof window !== "undefined") {
      localStorage.setItem(`messmate:dismissed-feedback:${memberId}:${current.date}:${current.meal}`, "true");
    }
    setDismissedKeys((prev) => [...prev, key]);
    setIsExpanded(false);
  };

  const getMealEmoji = (meal: Meal) => {
    if (meal === "Breakfast") return "🍳";
    if (meal === "Lunch") return "🍱";
    return "🍲";
  };

  if (!isExpanded) {
    return (
      <Card className="md:col-span-12 p-4 border-emerald-200 dark:border-emerald-950/40 bg-gradient-to-r from-emerald-50/30 to-teal-50/30 dark:from-emerald-950/5 dark:to-teal-950/5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <span className="text-xl shrink-0">{getMealEmoji(current.meal)}</span>
            <div className="min-w-0 flex-1">
              <h3 className="font-bold text-sm sm:text-base text-foreground flex flex-wrap items-center gap-1.5 leading-snug">
                <span>Rate your recent {current.meal}</span>
                <Badge variant="secondary" className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold text-[10px] shrink-0">
                  Pending Feedback
                </Badge>
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5 truncate">
                Served on {formatDate(current.date)} • {current.items.join(", ")}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
            <button
              type="button"
              onClick={handleSkip}
              className="text-xs font-bold text-muted-foreground hover:text-foreground px-3 py-1.5 rounded-lg border border-border/60 hover:bg-muted/30 bg-transparent transition-colors cursor-pointer"
            >
              Skip
            </button>
            <Button
              type="button"
              onClick={() => setIsExpanded(true)}
              size="sm"
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 h-8"
            >
              Rate Now
            </Button>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card className="md:col-span-12 p-5 border-emerald-200 dark:border-emerald-950/40 bg-gradient-to-r from-emerald-50/30 to-teal-50/30 dark:from-emerald-950/5 dark:to-teal-950/5 shadow-sm space-y-4 animate-in fade-in slide-in-from-top-2 duration-200">
      <div className="flex items-center justify-between border-b pb-3 border-emerald-100 dark:border-emerald-950/20">
        <div className="flex items-center gap-2">
          <span className="text-xl">{getMealEmoji(current.meal)}</span>
          <div>
            <h3 className="font-bold text-sm sm:text-base text-foreground flex items-center gap-1.5">
              Rate your {current.meal}
              <Badge variant="secondary" className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-semibold text-[10px]">
                Pending Feedback
              </Badge>
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Served on {formatDate(current.date)}
            </p>
          </div>
        </div>
        {activeMeals.length > 1 && (
          <Badge variant="outline" className="text-xs font-semibold">
            +{activeMeals.length - 1} more pending
          </Badge>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-3">
            <label className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
              Dish Ratings
            </label>
            <div className="space-y-2">
              {current.items.map((item) => {
                const curRating = ratings[item] || 5;
                return (
                  <div
                    key={item}
                    className="flex items-center justify-between p-2 rounded-xl bg-background/50 border border-border/50 hover:bg-background/80 transition-colors"
                  >
                    <span className="text-xs sm:text-sm font-semibold pr-2">{item}</span>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRatings((prev) => ({ ...prev, [item]: star }))}
                          className="p-1 focus:outline-none transition-transform hover:scale-125 cursor-pointer bg-transparent border-0"
                        >
                          <Star
                            className={cn(
                              "h-5 w-5 transition-colors",
                              star <= curRating
                                ? "fill-amber-400 text-amber-400"
                                : "text-muted/40 hover:text-amber-300"
                            )}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-3 flex flex-col justify-between">
            <div className="space-y-2">
              <label className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
                Comments (Optional)
              </label>
              <textarea
                placeholder="What did you like or dislike? Any specific suggestions for the chef?"
                className="w-full min-h-[90px] rounded-xl border border-input bg-background/50 px-3 py-2 text-xs sm:text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary focus-visible:border-primary resize-none"
                value={comments}
                onChange={(e) => setComments(e.target.value)}
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
              <label className="flex items-center gap-2 text-xs font-semibold text-muted-foreground cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isAnonymous}
                  onChange={(e) => setIsAnonymous(e.target.checked)}
                  className="rounded border-input text-primary focus:ring-primary h-4 w-4"
                />
                Submit Anonymously
              </label>

              <div className="flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsExpanded(false)}
                  className="text-xs font-bold text-muted-foreground hover:text-foreground px-2 py-1.5 rounded-lg transition-colors cursor-pointer bg-transparent border-0"
                >
                  Collapse
                </button>
                <button
                  type="button"
                  onClick={handleSkip}
                  className="text-xs font-bold text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/20 px-2 py-1.5 rounded-lg transition-colors cursor-pointer bg-transparent border-0"
                >
                  Skip Meal
                </button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isSubmitting}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 h-8"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    "Submit"
                  )}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </form>
    </Card>
  );
}

function MemberPortal() {
  const authUser = useAuth((s) => s.user);
  const _hasHydrated = useAuth((s) => s._hasHydrated);
  const logout = useAuth((s) => s.logout);
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState<"today" | "pass" | "skips" | "account">("today");
  const [vacationStart, setVacationStart] = useState("");
  const [vacationEnd, setVacationEnd] = useState("");
  const [isOnline, setIsOnline] = useState(() => typeof navigator !== "undefined" ? navigator.onLine : true);

  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>(
    typeof window !== "undefined" && "Notification" in window ? Notification.permission : "default"
  );
  const [showPushBanner, setShowPushBanner] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window) || !authUser) return;
    const isDismissed = localStorage.getItem(`messmate:dismiss-push-banner:${authUser.id}`);
    if (Notification.permission === "default" && !isDismissed) {
      setShowPushBanner(true);
    }
  }, [authUser]);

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

  const todayStr = todayISO();
  const tomorrowStr = addDaysISO(todayStr, 1);

  const [showRequestForm, setShowRequestForm] = useState(false);
  const [showRenewalDialog, setShowRenewalDialog] = useState(false);
  const [renewalPlanId, setRenewalPlanId] = useState("");
  const [renewalStartDate, setRenewalStartDate] = useState(todayStr);

  const [showPassesList, setShowPassesList] = useState(false);
  const [guestName, setGuestName] = useState("");
  const [guestDate, setGuestDate] = useState(todayStr);
  const [guestMeal, setGuestMeal] = useState<Meal>("Lunch");

  const myPassesQ = useQuery({
    queryKey: ["my-guest-passes"],
    queryFn: () => guestPassesApi.myPasses(),
    enabled: !!authUser,
  });

  const createGuestPassM = useMutation({
    mutationFn: (args: { guestName?: string; date: string; meal: Meal }) =>
      guestPassesApi.create(args),
    onSuccess: () => {
      toast.success("Guest pass requested! Please pay at the counter to activate.");
      qc.invalidateQueries({ queryKey: ["my-guest-passes"] });
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to request guest pass");
    },
  });

  const meQ = useQuery({
    queryKey: ["member", authUser?.id],
    queryFn: () => membersApi.get(authUser!.id),
    enabled: !!authUser,
  });
  const isBirthday = useMemo(() => {
    const me = meQ.data;
    if (!me?.dob) return false;
    try {
      const today = new Date();
      // Ensure we parse correctly depending on "YYYY-MM-DD"
      const parts = me.dob.split("-");
      if (parts.length === 3) {
        const [, month, day] = parts;
        return today.getMonth() + 1 === parseInt(month, 10) && today.getDate() === parseInt(day, 10);
      }
      // Fallback
      const birthDate = new Date(me.dob);
      return today.getMonth() === birthDate.getMonth() && today.getDate() === birthDate.getDate();
    } catch {
      return false;
    }
  }, [meQ.data?.dob]);

  useEffect(() => {
    if (isBirthday) {
      setTimeout(() => {
        confetti({
          particleCount: 150,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#db2777', '#fbcfe8', '#fce7f3', '#f472b6'] // pinkish colors
        });
      }, 600);
    }
  }, [isBirthday]);

  const windowsQ = useQuery({ queryKey: ["windows"], queryFn: () => configApi.listWindows() });

  const wrappedQ = useQuery({
    queryKey: ["my-wrapped", authUser?.id],
    queryFn: () => membersApi.getMyWrapped(authUser!.id),
    enabled: !!authUser,
  });

  // Automatically focus the "pass" tab on initial login if any dining meal window is currently active
  const hasAutoRedirected = useRef(false);
  useEffect(() => {
    const windows = windowsQ.data ?? [];
    if (windows.length > 0 && !hasAutoRedirected.current) {
      const isAnyWindowActive = windows.some((w) => isWithinWindow(new Date(), w));
      if (isAnyWindowActive) {
        setActiveTab("pass");
      }
      hasAutoRedirected.current = true;
    }
  }, [windowsQ.data]);
  const logsQ = useQuery({
    queryKey: ["my-logs"],
    queryFn: () => scanApi.logs({ limit: 14 }),
    enabled: !!authUser,
    refetchInterval: 15_000,
    refetchIntervalInBackground: false,
  });
  const menusQ = useQuery({
    queryKey: ["menus", "day", todayStr],
    queryFn: () => menusApi.list({ date: todayStr }),
    enabled: !!authUser,
  });
  const notificationsQ = useQuery({
    queryKey: ["notifications-active"],
    queryFn: () => notificationsApi.list(),
    enabled: !!authUser,
  });

  const skipsQ = useQuery({
    queryKey: ["my-skips"],
    queryFn: () => skipsApi.listMySkips(todayStr, addDaysISO(todayISO(), 30)),
    enabled: !!authUser,
  });

  const qc = useQueryClient();
  const toggleSkipM = useMutation({
    mutationFn: (args: { date: string; meal: Meal; skip: boolean }) =>
      skipsApi.toggleSkip(args.date, args.meal, args.skip),
    onSuccess: (data) => {
      toast.success(
        data.skipped
          ? `Opted out of ${data.meal} for ${formatDate(data.date)}`
          : `Opted in to ${data.meal} for ${formatDate(data.date)}`
      );
      qc.invalidateQueries({ queryKey: ["my-skips"] });
      qc.invalidateQueries({ queryKey: ["my-logs"] });
      qc.invalidateQueries({ queryKey: ["qr-token-daily"] });
      qc.invalidateQueries({ queryKey: ["member"] });
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to toggle meal skip");
    },
  });

  const setVacationM = useMutation({
    mutationFn: (args: { startDate: string; endDate: string; cancel: boolean }) =>
      skipsApi.setVacation(args.startDate, args.endDate, args.cancel),
    onSuccess: (data) => {
      toast.success(data.message);
      qc.invalidateQueries({ queryKey: ["my-skips"] });
      qc.invalidateQueries({ queryKey: ["my-logs"] });
      qc.invalidateQueries({ queryKey: ["qr-token-daily"] });
      qc.invalidateQueries({ queryKey: ["member"] });
      setVacationStart("");
      setVacationEnd("");
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to set vacation");
    },
  });

  const unratedQ = useQuery({
    queryKey: ["unrated-meals"],
    queryFn: () => ratingsApi.getUnrated(),
    enabled: !!authUser,
  });

  const renewalReqQ = useQuery({
    queryKey: ["renewal-request"],
    queryFn: () => renewalsApi.getMyRequest(),
    enabled: !!authUser,
  });

  const plansQ = useQuery({
    queryKey: ["plans"],
    queryFn: () => configApi.listPlans(),
    enabled: !!authUser,
  });

  const createRenewalM = useMutation({
    mutationFn: (data: { planId: string; startDate: string }) => renewalsApi.create(data),
    onSuccess: () => {
      toast.success("Renewal request sent to admin!");
      qc.invalidateQueries({ queryKey: ["renewal-request"] });
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to submit request");
    },
  });

  const submitRatingM = useMutation({
    mutationFn: (args: {
      date: string;
      meal: Meal;
      ratings: Array<{ dish_name: string; rating: number }>;
      comments?: string;
      is_anonymous: boolean;
    }) => ratingsApi.submit(args),
    onSuccess: () => {
      toast.success("Thank you! Your feedback has been submitted.");
      qc.invalidateQueries({ queryKey: ["unrated-meals"] });
    },
    onError: (err: any) => {
      toast.error(err?.message || "Failed to submit feedback");
    },
  });

  const upcomingDays = useMemo(() => {
    const list = [];
    for (let i = 0; i < 7; i++) {
      list.push(addDaysISO(todayStr, i));
    }
    return list;
  }, [todayStr]);

  const getIsLocked = (dateStr: string, meal: Meal) => {
    const w = windows.find((x) => x.meal === meal);
    const startTimeStr = w?.startTime || (meal === "Breakfast" ? "07:00" : meal === "Lunch" ? "12:00" : "19:00");
    const mealStart = new Date(`${dateStr}T${startTimeStr}:00+05:30`);
    const now = new Date();
    return (mealStart.getTime() - now.getTime()) < 12 * 60 * 60 * 1000;
  };

  useEffect(() => {
    if (!_hasHydrated) return;
    if (!authUser || authUser.role !== "member") navigate({ to: "/login" });
  }, [_hasHydrated, authUser, navigate]);

  if (!_hasHydrated || !authUser) return null;
  if (meQ.isLoading) {
    return <GhostLoader size="fullscreen" />;
  }
  if (meQ.isError || !meQ.data) {
    return (
      <div className="grid min-h-screen place-items-center p-6 text-center">
        <div>
          <p className="text-destructive">Couldn't load your profile.</p>
          <p className="mt-1 text-sm text-muted-foreground">Make sure the backend is running.</p>
          <Button className="mt-4" onClick={() => meQ.refetch()}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  const me = meQ.data;

  if (!me.emailVerified) {
    return <EmailVerificationPanel member={me} onVerified={() => meQ.refetch()} />;
  }

  const sub = me.subscription;
  const planEndStr = sub.endDate ? sub.endDate.split("T")[0] : undefined;

  // Calculate if plan is in the future
  const startsIn = daysRemaining(sub.startDate);
  const isFuturePlan = startsIn > 0;

  const todaysSkips = skipsQ.data
    ? skipsQ.data.filter((s) => s.date === todayStr).map((s) => s.meal)
    : [];
  const isFullySkippedToday =
    sub.meals.length > 0 && sub.meals.every((m) => todaysSkips.includes(m));

  // Calculate grace period: 3 days from start
  const daysSinceStart = Math.max(0, startsIn * -1);
  const gracePeriod = 3;
  const inGracePeriod = !sub.isPaid && daysSinceStart <= gracePeriod;

  const left = daysRemaining(sub.endDate);
  const expired = left < 0;
  const locked = (!sub.isPaid && !inGracePeriod) || expired;

  const windows = windowsQ.data ?? [];
  const getGuestPriceOf = (mealType: Meal) => {
    const w = windows.find((x) => x.meal === mealType);
    return w?.guestPrice !== undefined ? w.guestPrice : (mealType === "Breakfast" ? 80 : 120);
  };
  const myLogs = logsQ.data ?? [];

  // Build today's usage from logs
  const todaysUsed: Record<Meal, boolean> = { Breakfast: false, Lunch: false, Dinner: false };
  myLogs.forEach((l) => {
    if (l.date === todayStr && l.status === "allowed") todaysUsed[l.meal] = true;
  });

  const menus = menusQ.data ?? [];
  const activeMeal = windows.find((w) => isWithinWindow(new Date(), w))?.meal;

  const stateOf = (meal: Meal) => {
    if (!sub.meals.includes(meal)) return "not-in-plan" as const;
    if (todaysUsed[meal]) return "used" as const;
    const w = windows.find((x) => x.meal === meal);
    if (!w || !isWithinWindow(new Date(), w)) return "window-closed" as const;
    return "available" as const;
  };

  return (
    <div className="min-h-screen bg-linear-to-b from-background via-background/98 to-primary/[0.01] pb-12 relative overflow-hidden">
      {/* Decorative premium ambient glow circles */}
      <div className="absolute top-[-10%] left-[-15%] w-[50%] h-[40%] bg-primary/[0.03] dark:bg-primary/[0.015] blur-[100px] rounded-full pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-15%] w-[50%] h-[40%] bg-primary/[0.02] dark:bg-primary/[0.01] blur-[120px] rounded-full pointer-events-none" />

      {!isOnline && (
        <div className="bg-gradient-to-r from-amber-500 to-orange-600 text-white px-4 py-2.5 text-center text-xs font-semibold flex items-center justify-center gap-2 shadow-sm border-b border-white/10 animate-in slide-in-from-top duration-300">
          <span className="inline-block h-2 w-2 rounded-full bg-white animate-pulse shrink-0" />
          <span>Running Offline — Showing cached passes. Your offline code remains fully valid.</span>
        </div>
      )}
      <header className="sticky top-0 z-10 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-2xl md:max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-full bg-gradient-primary text-sm font-bold text-white overflow-hidden shadow-sm">
              {me.photoUrl ? (
                <ImagePreview src={me.photoUrl} alt={me.name} className="w-full h-full object-cover" />
              ) : (
                me.name
                  .split(" ")
                  .map((n) => n[0])
                  .slice(0, 2)
                  .join("")
              )}
            </div>
            <div>
              <div className="text-sm font-semibold">{me.name}</div>
              <div className="text-xs text-muted-foreground">
                {me.memberId}
                {me.mobile && <> · 📞 {me.mobile}</>}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button variant="ghost" size="sm" asChild className="cursor-pointer">
              <Link to="/login" onClick={() => logout()}>
                <LogOut className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Premium Segmented Tab Selector — visible on all screen sizes */}
      <div className="flex border-b bg-background/80 backdrop-blur sticky top-[65px] z-10 px-4 py-2 justify-center">
        <div className="flex w-full max-w-2xl bg-muted/50 dark:bg-muted/25 p-1 rounded-xl gap-1">
          {([
            { key: "today" as const, icon: <UtensilsCrossed className="h-4 w-4" />, label: "Today's Meals", shortLabel: "Today" },
            { key: "pass" as const, icon: <QrCode className="h-4 w-4" />, label: "Dining Pass", shortLabel: "Pass" },
            { key: "skips" as const, icon: <TrendingDown className="h-4 w-4" />, label: "Vacation Mode", shortLabel: "Vacation" },
            { key: "account" as const, icon: <CreditCard className="h-4 w-4" />, label: "My Plan", shortLabel: "Account" },
          ]).map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                "flex-1 flex items-center justify-center gap-1.5 sm:gap-2 py-2.5 text-xs sm:text-sm font-bold transition-all duration-300 rounded-lg cursor-pointer",
                activeTab === tab.key
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground hover:bg-background/50"
              )}
            >
              {tab.icon}
              <span className="hidden sm:inline">{tab.label}</span>
              <span className="sm:hidden">{tab.shortLabel}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Main Content — shows active tab only */}
      <main className="mx-auto max-w-5xl space-y-4 p-4">
        {/* Enable Push Notifications Banner (User-gesture permission request) */}
        {showPushBanner && (
          <Card className="p-4 border-indigo-200 dark:border-indigo-950/40 bg-gradient-to-r from-indigo-50/30 to-violet-50/30 dark:from-indigo-950/5 dark:to-violet-950/5 shadow-sm mb-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <span className="text-xl shrink-0">🔔</span>
                <div className="min-w-0 flex-1">
                  <h3 className="font-bold text-sm sm:text-base text-foreground leading-snug">
                    Enable Web Push Notifications
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Stay updated with real-time dining alerts, guest pass approvals, and kitchen board notices.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                <button
                  type="button"
                  onClick={() => {
                    localStorage.setItem(`messmate:dismiss-push-banner:${authUser.id}`, "true");
                    setShowPushBanner(false);
                  }}
                  className="text-xs font-bold text-muted-foreground hover:text-foreground px-3 py-1.5 rounded-lg border border-border/60 hover:bg-muted/30 bg-transparent transition-colors cursor-pointer"
                >
                  Later
                </button>
                <Button
                  type="button"
                  onClick={async () => {
                    const { checkAndRegisterPush } = await import("@/lib/messmate/pushHelper");
                    await checkAndRegisterPush();
                    if ("Notification" in window) {
                      setNotificationPermission(Notification.permission);
                      if (Notification.permission === "granted") {
                        setShowPushBanner(false);
                        toast.success("Push notifications enabled successfully!");
                      } else if (Notification.permission === "denied") {
                        setShowPushBanner(false);
                        toast.error("Notification permission denied. Please enable them in your browser settings.");
                      }
                    }
                  }}
                  size="sm"
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-4 h-8"
                >
                  Enable
                </Button>
              </div>
            </div>
          </Card>
        )}

        {/* Birthday Banner */}
        {isBirthday && (
          <div className="mb-4 animate-in fade-in slide-in-from-top-4 duration-700">
            <Card className="p-5 sm:p-6 border-pink-200 dark:border-pink-900/40 bg-gradient-to-r from-pink-50 via-pink-100/50 to-pink-50 dark:from-pink-950/20 dark:via-pink-900/10 dark:to-pink-950/20 shadow-sm relative overflow-hidden text-center">
              {/* Decorative elements */}
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-pink-400 to-rose-400" />
              <div className="absolute -top-4 -left-4 text-4xl opacity-20 rotate-12 select-none pointer-events-none">🎈</div>
              <div className="absolute -bottom-2 -right-2 text-5xl opacity-20 -rotate-12 select-none pointer-events-none">🎁</div>
              
              <div className="relative z-10 flex flex-col items-center justify-center gap-2">
                <div className="text-4xl animate-bounce">🎂</div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-pink-700 dark:text-pink-300">
                  Happy Birthday, {me?.name?.split(' ')[0]}!
                </h2>
                <p className="text-sm text-pink-600/80 dark:text-pink-400 max-w-md mx-auto">
                  Wishing you a fantastic day filled with joy, laughter, and great food! Enjoy your special day.
                </p>
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="mt-2 border-pink-300 text-pink-700 hover:bg-pink-100 dark:border-pink-800 dark:text-pink-300 dark:hover:bg-pink-900/50 rounded-full px-6 font-bold shadow-sm cursor-pointer"
                  onClick={() => {
                    confetti({
                      particleCount: 100,
                      spread: 60,
                      origin: { y: 0.6 }
                    });
                  }}
                >
                  Celebrate! 🎉
                </Button>
              </div>
            </Card>
          </div>
        )}

        {/* Active Notifications Banner */}
        {notificationsQ.data && notificationsQ.data.length > 0 && (
          <div className="space-y-3 mb-4">
            {notificationsQ.data.map((n) => {
              const isHoliday = n.type === "holiday";
              return (
                <div
                  key={n.id}
                  className={cn(
                    "rounded-xl border overflow-hidden shadow-sm transition-all duration-300 bg-card",
                    isHoliday
                      ? "border-red-200 dark:border-red-900/40"
                      : "border-blue-200 dark:border-blue-900/40"
                  )}
                >
                  {/* Top Status Header Strip */}
                  <div
                    className={cn(
                      "px-4 py-2 text-xs font-bold uppercase tracking-wider text-white",
                      isHoliday ? "bg-red-600 dark:bg-red-800" : "bg-blue-600 dark:bg-blue-800"
                    )}
                  >
                    {isHoliday && n.holidayDate ? formatHolidayDate(n) : "Announcement"}
                  </div>

                  {/* Card Body content below the header */}
                  <div className="p-4 flex gap-3 items-start">
                    <span className="text-xl sm:text-2xl shrink-0 mt-0.5">
                      {isHoliday ? "⚠️" : "📢"}
                    </span>
                    <div>
                      <h4 className="font-bold text-sm sm:text-base leading-snug">
                        {n.title}
                      </h4>
                      <p className="text-xs sm:text-sm text-muted-foreground mt-1 leading-relaxed">
                        {n.content}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Food Quality Feedback Widget */}
        {unratedQ.data && unratedQ.data.length > 0 && (
          <div className="mb-4">
            <FeedbackWidget
              memberId={authUser.id}
              unratedMeals={unratedQ.data}
              onSubmit={(payload) => submitRatingM.mutate(payload)}
              isSubmitting={submitRatingM.isPending}
            />
          </div>
        )}

        {/* ═══════════════ TAB: DINING PASS ═══════════════ */}
        {activeTab === "pass" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
            {/* Left: QR Pass */}
            <div className="space-y-4">
              {/* Expiry Warning */}
              {!expired && left <= 3 && sub.isPaid && (
                <Card className="border-warning/40 bg-warning/10 p-4 animate-pulse transition-all duration-300 hover:shadow-md hover:translate-y-[-2px]">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="mt-0.5 h-5 w-5 text-warning animate-bounce" />
                    <div>
                      <div className="font-semibold">
                        Plan expires in {left} day{left === 1 ? "" : "s"}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        Contact admin to renew before it expires.
                      </div>
                    </div>
                  </div>
                </Card>
              )}

              {/* Secure Dining Pass QR */}
              <Card className="p-5 sm:p-6 shadow-sm transition-all duration-300 hover:shadow-md hover:translate-y-[-2px]">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <div className="text-xs uppercase tracking-wider text-muted-foreground">
                      Your Pass
                    </div>
                    <div className="font-display text-xl font-bold">Scan at counter</div>
                  </div>
                  <UtensilsCrossed className="h-5 w-5 text-primary" />
                </div>
                <div className="grid place-items-center py-4">
                  {isFuturePlan ? (
                    <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-muted/60 bg-muted/20 p-8 text-center w-full max-w-sm">
                      <Calendar className="h-10 w-10 text-muted-foreground" />
                      <div className="font-display text-xl font-bold text-muted-foreground">
                        Starts in {startsIn} day{startsIn === 1 ? "" : "s"}
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        Your plan is scheduled to start on {formatDate(sub.startDate)}. Your QR code will appear here then.
                      </p>
                    </div>
                  ) : locked ? (
                    <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-destructive/40 bg-destructive/5 p-8 text-center w-full max-w-sm">
                      <Lock className="h-10 w-10 text-destructive" />
                      <div className="font-display text-xl font-bold text-destructive">
                        {expired ? "Plan Expired" : "Payment Pending"}
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        {expired
                          ? "Your 30-day plan has ended. Contact admin to renew."
                          : `Your subscription payment is pending (Due: ${formatINR(sub.dueAmount)}). Contact admin.`}
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-4 w-full">
                      {inGracePeriod && (
                        <Badge
                          variant="outline"
                          className="border-amber-500 bg-amber-50 text-amber-600"
                        >
                          Grace Period: {gracePeriod - daysSinceStart} days left to pay
                        </Badge>
                      )}
                      {isFullySkippedToday ? (
                        <div className="p-8 text-center bg-muted/40 rounded-2xl border border-dashed flex flex-col items-center max-w-[250px]">
                          <div className="text-4xl mb-2">🏖️</div>
                          <h3 className="font-bold text-lg text-foreground">On Vacation</h3>
                          <p className="text-xs text-muted-foreground mt-1">
                            Your meals are paused for today. No QR code needed.
                          </p>
                        </div>
                      ) : (
                        <QRCanvas meals={sub.meals} />
                      )}
                    </div>
                  )}
                </div>
              </Card>
            </div>

            {/* Right: Guest Passes Card */}
            <Card className="p-5 sm:p-6 shadow-sm space-y-4 transition-all duration-300 hover:shadow-md hover:translate-y-[-2px]">
              <div className="flex items-center justify-between border-b pb-2">
                <div>
                  <div className="text-xs uppercase tracking-wider text-muted-foreground">
                    Visitors
                  </div>
                  <div className="font-display text-lg font-bold">Guest Passes</div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 rounded-lg text-xs font-bold cursor-pointer"
                  onClick={() => setShowRequestForm(!showRequestForm)}
                >
                  {showRequestForm ? "Cancel" : "+ Request Pass"}
                </Button>
              </div>

              {showRequestForm && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!guestDate) return;
                    createGuestPassM.mutate({
                      guestName: guestName.trim() || "Guest",
                      date: guestDate,
                      meal: guestMeal,
                    }, {
                      onSuccess: () => {
                        setGuestName("");
                        setShowRequestForm(false);
                      }
                    });
                  }}
                  className="space-y-3 p-3.5 rounded-xl bg-muted/40 border border-border/50 animate-in fade-in slide-in-from-top-1 duration-250"
                >
                  <div className="font-bold text-xs uppercase tracking-wider text-muted-foreground">
                    New Guest Ticket
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Guest Name</label>
                    <Input
                      placeholder="Enter guest name..."
                      className="h-9 px-3 rounded-lg text-xs"
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Date</label>
                      <Input
                        type="date"
                        className="h-9 px-3 rounded-lg text-xs cursor-pointer"
                        min={todayStr}
                        value={guestDate}
                        onChange={(e) => setGuestDate(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Meal</label>
                      <select
                        className="w-full h-9 px-2 rounded-lg border border-input bg-background text-xs font-semibold"
                        value={guestMeal}
                        onChange={(e) => setGuestMeal(e.target.value as Meal)}
                      >
                        <option value="Breakfast">Breakfast (₹{getGuestPriceOf("Breakfast")})</option>
                        <option value="Lunch">Lunch (₹{getGuestPriceOf("Lunch")})</option>
                        <option value="Dinner">Dinner (₹{getGuestPriceOf("Dinner")})</option>
                      </select>
                    </div>
                  </div>

                  <Button
                    type="submit"
                    className="w-full h-9 rounded-lg text-xs font-bold shadow-sm"
                    disabled={createGuestPassM.isPending}
                  >
                    {createGuestPassM.isPending ? (
                      <Loader2 className="h-3 w-3 animate-spin mr-1" />
                    ) : null}
                    Submit Request (₹{getGuestPriceOf(guestMeal)})
                  </Button>
                </form>
              )}

              {/* List of passes (Collapsible) */}
              <div className="border-t pt-3 space-y-3">
                <button
                  type="button"
                  onClick={() => setShowPassesList(!showPassesList)}
                  className="w-full flex items-center justify-between text-[11px] font-bold text-muted-foreground uppercase tracking-wider hover:text-foreground transition-colors cursor-pointer"
                >
                  <span>My Requested Passes ({myPassesQ.data?.length || 0})</span>
                  <ChevronDown className={`h-4 w-4 transition-transform duration-205 ${showPassesList ? "rotate-180" : ""}`} />
                </button>

                {showPassesList && (
                  <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1 animate-in fade-in slide-in-from-top-1 duration-200">
                    {myPassesQ.isLoading ? (
                      <div className="text-center py-4 text-xs text-muted-foreground font-semibold flex items-center justify-center gap-1.5">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading passes...
                      </div>
                    ) : myPassesQ.data?.length === 0 ? (
                      <div className="text-center py-6 text-xs text-muted-foreground font-medium">
                        No guest passes requested yet.
                      </div>
                    ) : (
                      myPassesQ.data?.map((gp) => {
                        const shareText = encodeURIComponent(
                          `Here is your Mess Guest Pass for ${gp.meal} on ${gp.date}. Present this link to scan: ${window.location.origin}/guest-pass/${gp.qr_token}`
                        );
                        const whatsappLink = `https://api.whatsapp.com/send?text=${shareText}`;

                        return (
                          <div
                            key={gp.id}
                            className="p-3 rounded-xl border border-border/80 bg-background hover:bg-muted/10 transition-colors flex flex-col gap-2.5"
                          >
                            <div className="flex items-start justify-between gap-1.5">
                              <div className="min-w-0 flex-1">
                                <div className="font-bold text-xs text-slate-800 dark:text-slate-200 truncate">
                                  {gp.guest_name}
                                </div>
                                <div className="text-[10px] text-muted-foreground mt-0.5 flex flex-wrap items-center gap-1">
                                  <span>{gp.date}</span>
                                  <span>•</span>
                                  <span className="font-bold text-primary">{gp.meal}</span>
                                </div>
                              </div>
                              <Badge
                                variant="secondary"
                                className={`text-[9px] font-bold py-0 px-2 shrink-0 ${
                                  gp.status === "active"
                                    ? "bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400"
                                    : gp.status === "used"
                                      ? "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                                      : gp.status === "pending_approval"
                                        ? "bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400"
                                        : "bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400"
                                }`}
                              >
                                {gp.status === "pending_approval" ? "Pending Cash" : gp.status}
                              </Badge>
                            </div>

                            <div className="flex items-center justify-between gap-2 border-t pt-2 mt-0.5">
                              <span className="text-[10px] font-extrabold text-slate-600 dark:text-slate-400">
                                ₹{gp.price}
                              </span>

                              <div className="flex items-center gap-2">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  asChild
                                  className="h-7 px-2 rounded-md text-[10px] font-bold text-primary hover:text-primary hover:bg-primary/5 cursor-pointer"
                                >
                                  <Link to="/guest-pass/$token" params={{ token: gp.qr_token }}>
                                    View Pass
                                  </Link>
                                </Button>
                                {gp.status === "active" && (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    asChild
                                    className="h-7 px-2.5 rounded-md text-[10px] font-bold border-emerald-500/30 text-emerald-600 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/20 cursor-pointer"
                                  >
                                    <a
                                      href={whatsappLink}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                    >
                                      Share Pass
                                    </a>
                                  </Button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            </Card>
          </div>
        )}

        {/* ═══════════════ TAB: TODAY'S MEALS ═══════════════ */}
        {activeTab === "today" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
            {/* Today's Menu */}
            <Card className="p-4 sm:p-5 shadow-sm border-border bg-card transition-all duration-300 hover:shadow-md hover:translate-y-[-2px]">
              <div className="mb-3 flex items-center justify-between">
                <div className="font-display text-base sm:text-lg font-bold flex items-center gap-1.5">
                  <span>🍽️</span> Today's Menu
                </div>
                <Badge
                  variant="secondary"
                  className="text-[10px] font-semibold tracking-wide bg-primary/10 text-primary"
                >
                  Fresh & Hygienic
                </Badge>
              </div>
              <div className="space-y-3">
                {menusQ.isLoading ? (
                  <div className="py-6 text-center text-xs text-muted-foreground">
                    Loading today's menu…
                  </div>
                ) : menus.length === 0 ? (
                  <div className="py-6 text-center text-xs text-muted-foreground italic">
                    No menu items configured for today yet.
                  </div>
                ) : (
                  (["Breakfast", "Lunch", "Dinner"] as Meal[]).map((mealType) => {
                    const dietType = sub.dietType || "Veg";
                    const mealMenus = menus.filter(
                      (x) =>
                        x.meal === mealType &&
                        (dietType === "Both"
                          ? true
                          : x.dietType === dietType || (!x.dietType && dietType === "Veg"))
                    );

                    const isActive = activeMeal === mealType;
                    const w = windows.find((x) => x.meal === mealType);
                    const timeStr = w
                      ? `(${formatTime12h(w.startTime)} - ${formatTime12h(w.endTime)})`
                      : "";

                    return (
                      <div
                        key={mealType}
                        className={cn(
                          "rounded-xl p-3 border transition-all duration-200",
                          isActive
                            ? "bg-primary/5 border-primary shadow-xs ring-1 ring-primary/20"
                            : "bg-muted/10 border-muted/40 opacity-75",
                        )}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm">
                              {mealType === "Breakfast" ? "🍳" : mealType === "Lunch" ? "🍛" : "🍲"}
                            </span>
                            <span className="font-bold text-sm">{mealType}</span>
                            <span className="text-[10px] text-muted-foreground font-normal">
                              {timeStr}
                            </span>
                          </div>
                          {isActive && (
                            <Badge className="bg-primary hover:bg-primary text-[9px] font-extrabold tracking-wider px-2 py-0.5 animate-pulse">
                              ACTIVE MEAL
                            </Badge>
                          )}
                        </div>

                        {mealMenus.length > 0 ? (
                          mealMenus.map((m, i) => (
                            <div key={i} className={cn("space-y-1.5", i > 0 && "mt-3 pt-3 border-t border-border/50")}>
                              {dietType === "Both" && m.dietType && (
                                <div className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1">
                                  {m.dietType} Option
                                </div>
                              )}
                              <div className="flex flex-wrap gap-1">
                                {m.items.map((item) => (
                                  <span
                                    key={item}
                                    className="bg-background/80 dark:bg-background/40 border border-border text-foreground px-2 py-0.5 rounded-full text-[11px] font-medium shadow-xs"
                                  >
                                    {item}
                                  </span>
                                ))}
                              </div>
                              {m.notes && (
                                <p className="text-[11px] text-primary font-semibold italic mt-1 pl-1 border-l-2 border-primary/40">
                                  💡 {m.notes}
                                </p>
                              )}
                            </div>
                          ))
                        ) : (
                          <p className="text-[11px] text-muted-foreground/60 italic pl-1">
                            No menu items added yet.
                          </p>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </Card>

            {/* Today's Meals Status */}
            <Card className="p-4 sm:p-5 shadow-sm transition-all duration-300 hover:shadow-md hover:translate-y-[-2px]">
              <div className="mb-3 flex items-center justify-between">
                <div className="font-display text-base sm:text-lg font-bold">Today's Meals</div>
                <PlanBadge planId={sub.planId} label={sub.planLabel} />
              </div>
              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                {MEALS.map((m) => (
                  <MealChip key={m} meal={m} state={stateOf(m)} />
                ))}
              </div>
            </Card>
          </div>
        )}

        {/* ═══════════════ TAB: SKIP PLANNER / VACATION MODE ═══════════════ */}
        {activeTab === "skips" && (
          <div className="max-w-2xl mx-auto w-full animate-in fade-in slide-in-from-bottom-2 duration-300">
            <Card className="p-4 sm:p-5 shadow-sm space-y-4 border-border bg-card transition-all duration-300 hover:shadow-md hover:translate-y-[-2px]">
              <div className="flex items-center justify-between border-b pb-2">
                <div className="font-display text-base sm:text-lg font-bold flex items-center gap-1.5">
                  <span>🏖️</span> Vacation Mode
                </div>
                <Badge variant="secondary" className="text-[10px] font-semibold bg-blue-100 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300">
                  Min 2 Days
                </Badge>
              </div>

              <p className="text-xs text-muted-foreground leading-relaxed">
                Going out of town? Plan your absence to pause your meals and save your credits. Vacations must be at least 2 days long and can only be planned starting from tomorrow.
              </p>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Start Date</Label>
                  <Input 
                    type="date"
                    min={tomorrowStr}
                    max={planEndStr}
                    value={vacationStart}
                    onChange={(e) => setVacationStart(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">End Date</Label>
                  <Input 
                    type="date"
                    min={vacationStart || tomorrowStr}
                    max={planEndStr}
                    value={vacationEnd}
                    onChange={(e) => setVacationEnd(e.target.value)}
                  />
                </div>
              </div>
              <Button 
                className="w-full" 
                disabled={!vacationStart || !vacationEnd || setVacationM.isPending}
                onClick={() => {
                  const start = new Date(vacationStart);
                  const end = new Date(vacationEnd);
                  if (end <= start) {
                    toast.error("Vacation must be at least 2 days long");
                    return;
                  }
                  if (vacationStart <= todayStr) {
                    toast.error("Vacations can only be planned starting from tomorrow");
                    return;
                  }
                  setVacationM.mutate({ startDate: vacationStart, endDate: vacationEnd, cancel: false });
                }}
              >
                {setVacationM.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Confirm Vacation
              </Button>

              <div className="mt-6 pt-4 border-t">
                <h4 className="text-sm font-semibold mb-3">Upcoming Skipped Days</h4>
                {skipsQ.isLoading ? (
                  <div className="text-center py-4"><Loader2 className="h-4 w-4 animate-spin mx-auto text-muted-foreground" /></div>
                ) : skipsQ.data && skipsQ.data.length > 0 ? (
                  <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                    {Array.from(new Set(skipsQ.data.map(s => s.date))).sort().filter(d => d > todayStr).length > 0 ? (
                      Array.from(new Set(skipsQ.data.map(s => s.date))).sort().filter(d => d > todayStr).map(dateStr => (
                        <div key={dateStr} className="flex items-center justify-between p-3 rounded-lg border bg-muted/10 hover:bg-muted/30 transition-colors">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium">{formatDate(dateStr)}</span>
                            <Badge variant="outline" className="text-[10px] text-muted-foreground">All Meals</Badge>
                          </div>
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="text-destructive hover:bg-destructive/10 hover:text-destructive h-8 text-xs px-2"
                            onClick={() => setVacationM.mutate({ startDate: dateStr, endDate: dateStr, cancel: true })}
                            disabled={setVacationM.isPending}
                          >
                            Cancel
                          </Button>
                        </div>
                      ))
                    ) : (
                      <div className="text-center text-sm text-muted-foreground py-4">No upcoming vacations planned.</div>
                    )}
                  </div>
                ) : (
                  <div className="text-center text-sm text-muted-foreground py-4">No upcoming vacations planned.</div>
                )}
              </div>
            </Card>
          </div>
        )}

        {/* ═══════════════ TAB: MY PLAN / ACCOUNT ═══════════════ */}
        {activeTab === "account" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
            {/* Subscription Progress Card */}
            <Card className="overflow-hidden p-0 shadow-sm transition-all duration-300 hover:shadow-md hover:translate-y-[-2px]">
              <div className="bg-gradient-primary p-5 text-white">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-xs uppercase tracking-wider opacity-70">Current Plan</div>
                    <div className="font-display text-2xl font-bold">{sub.planLabel}</div>
                    <div className="mt-1 text-sm opacity-80">
                      {formatINR(sub.pricePerMonth)} / month
                    </div>
                  </div>
                  <div className="text-right">
                    <Badge
                      className={
                        sub.isPaid
                          ? "bg-success text-success-foreground"
                          : "bg-destructive text-destructive-foreground"
                      }
                    >
                      {sub.isPaid ? "Paid" : "Unpaid"}
                    </Badge>
                    {sub.dueAmount > 0 && (
                      <div className="mt-1 text-[10px] font-bold text-white">
                        Due: {formatINR(sub.dueAmount)}
                      </div>
                    )}
                  </div>
                </div>
                <div className="mt-3 flex gap-2 text-2xl">
                  {sub.meals.includes("Breakfast") && <span>🌅</span>}
                  {sub.meals.includes("Lunch") && <span>🍱</span>}
                  {sub.meals.includes("Dinner") && <span>🌙</span>}
                </div>
              </div>
              <div className="p-5">
                <SubscriptionBar sub={sub} />

                {(expired || left <= 3) && (
                  <div className="mt-4 pt-4 border-t">
                    <div className="flex flex-col gap-2">
                      <div className="text-sm font-semibold">Ready to renew?</div>
                      {renewalReqQ.data ? (
                        <Button disabled variant="outline" className="w-full text-muted-foreground border-dashed">
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Renewal Requested
                        </Button>
                      ) : (
                        <Dialog open={showRenewalDialog} onOpenChange={setShowRenewalDialog}>
                          <DialogTrigger asChild>
                            <Button className="w-full font-bold">Request Renewal</Button>
                          </DialogTrigger>
                          <DialogContent className="w-[90vw] max-w-md rounded-xl sm:max-w-[400px] p-5">
                            <div className="mb-4 text-lg font-bold">Request Plan Renewal</div>
                            <div className="space-y-4">
                              <div className="space-y-1.5">
                                <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Select Plan</label>
                                <Select 
                                  value={renewalPlanId || sub.planId} 
                                  onValueChange={(val) => setRenewalPlanId(val)}
                                >
                                  <SelectTrigger className="w-full">
                                    <SelectValue placeholder="Select a plan" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {plansQ.isLoading ? (
                                      <SelectItem value={sub.planId}>{sub.planLabel} (Loading...)</SelectItem>
                                    ) : (
                                      plansQ.data?.map(plan => (
                                        <SelectItem key={plan.planId} value={plan.planId}>
                                          {plan.label} {plan.planId === sub.planId ? "(Current)" : ""} - {formatINR(plan.pricePerMonth)}/mo
                                        </SelectItem>
                                      ))
                                    )}
                                  </SelectContent>
                                </Select>
                              </div>
                              <div className="space-y-1.5">
                                <label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Start Date</label>
                                <Input 
                                  type="date" 
                                  min={todayStr} 
                                  value={renewalStartDate}
                                  onChange={(e) => setRenewalStartDate(e.target.value)}
                                />
                              </div>
                              <Button 
                                className="w-full" 
                                disabled={createRenewalM.isPending}
                                onClick={() => {
                                  createRenewalM.mutate({
                                    planId: renewalPlanId || sub.planId,
                                    startDate: renewalStartDate
                                  }, {
                                    onSuccess: () => setShowRenewalDialog(false)
                                  });
                                }}
                              >
                                {createRenewalM.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                                Submit Request
                              </Button>
                            </div>
                          </DialogContent>
                        </Dialog>
                      )}
                    </div>
                  </div>
                )}
                
                <WrappedStatsDialog wrappedData={wrappedQ.data} />
              </div>
            </Card>

            {/* Historical Check-in Scan logs */}
            <Card className="p-4 sm:p-5 shadow-sm transition-all duration-300 hover:shadow-md hover:translate-y-[-2px]">
              <div className="mb-3 flex items-center gap-2 border-b pb-2">
                <History className="h-4 w-4 text-muted-foreground" />
                <div className="font-display text-lg font-bold">Recent Scans</div>
              </div>
              {myLogs.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">No scans yet.</p>
              ) : (
                <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
                  {myLogs.map((l) => (
                    <div
                      key={l.id}
                      className="flex items-center justify-between rounded-lg border p-3 text-sm bg-muted/5 hover:bg-muted/10 transition-all"
                    >
                      <div>
                        <div className="font-medium">
                          {l.meal}{" "}
                          <span className="text-[10px] text-muted-foreground font-normal">
                            · {formatTimestamp(l.timestamp)}
                          </span>
                        </div>
                        {l.status === "denied" && (
                          <div className="text-[10px] text-destructive font-medium mt-0.5">
                            {l.denialReason}
                          </div>
                        )}
                      </div>
                      <Badge
                        variant={l.status === "allowed" ? "default" : "destructive"}
                        className={l.status === "allowed" ? "bg-success text-success-foreground" : ""}
                      >
                        {l.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )}
      </main>
    </div>
  );
}

function EmailVerificationPanel({ member, onVerified }: { member: any; onVerified: () => void }) {
  const [otp, setOtp] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const logout = useAuth((s) => s.logout);
  const navigate = useNavigate();

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.length !== 6) {
      toast.error("Please enter a valid 6-digit verification code.");
      return;
    }

    setSubmitting(true);
    try {
      await authApi.verifyEmail(otp);
      toast.success("Email verified successfully! Welcome to Mom's Kitchen.");
      onVerified();
    } catch (err: any) {
      toast.error(err?.message || "Invalid or expired verification code.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    setResending(true);
    try {
      await authApi.resendVerification();
      toast.success("Verification code resent to your email!");
    } catch (err: any) {
      toast.error(err?.message || "Failed to resend verification code.");
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-card border rounded-3xl p-6 sm:p-8 shadow-xl relative overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-500">
        
        {/* Heritage Forest Green Top Bar decoration */}
        <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-primary" />

        <div className="flex flex-col items-center text-center">
          <div className="h-16 w-16 bg-primary/10 rounded-full flex items-center justify-center mb-6 text-primary animate-pulse">
            <Mail className="h-8 w-8" />
          </div>
          
          <h2 className="text-2xl font-bold tracking-tight text-foreground mb-2">
            Verify Your Email
          </h2>
          
          <p className="text-sm text-muted-foreground mb-6 max-w-sm">
            We have sent a 6-digit verification code to <span className="font-semibold text-foreground">{member.email}</span>. Please enter it below to activate your meal plan.
          </p>

          <form onSubmit={handleVerify} className="w-full space-y-5">
            <div className="space-y-2 text-left">
              <label className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Verification Code
              </label>
              <input
                type="text"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                placeholder="Enter 6-digit code"
                className="w-full text-center tracking-[0.5em] text-2xl font-bold rounded-xl border border-input bg-background px-3 py-4 shadow-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary placeholder:tracking-normal placeholder:text-sm placeholder:font-normal"
                disabled={submitting}
              />
              <div className="text-[11px] text-muted-foreground text-center">
                OTP is valid for <span className="font-semibold text-foreground">5 minutes</span>.
              </div>
            </div>

            <Button type="submit" className="w-full h-12 rounded-xl text-base font-semibold" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Verifying...
                </>
              ) : (
                <>
                  Verify Code <ArrowRight className="ml-2 h-4 w-4" />
                </>
              )}
            </Button>
          </form>

          <div className="mt-6 flex flex-col sm:flex-row items-center justify-between w-full gap-4 pt-4 border-t text-sm">
            <button
              onClick={handleResend}
              disabled={resending || submitting}
              className="text-primary hover:underline font-medium focus:outline-none disabled:opacity-50"
            >
              {resending ? "Sending code..." : "Resend code"}
            </button>
            
            <button
              onClick={async () => {
                await logout();
                navigate({ to: "/login" });
              }}
              className="text-destructive hover:underline font-medium flex items-center gap-1 focus:outline-none"
            >
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}

function WrappedStatsDialog({ wrappedData }: { wrappedData: any }) {
  if (!wrappedData) return null;
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" className="w-full mt-4 bg-primary/5 dark:bg-primary/10 text-primary border-primary/20 hover:bg-primary/10 hover:text-primary">
          <Star className="w-4 h-4 mr-2" /> My Food Journey 🏆
        </Button>
      </DialogTrigger>
      <DialogContent className="w-[92vw] sm:max-w-md mx-auto rounded-[2rem] sm:rounded-[2rem] p-0 overflow-hidden bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-900 dark:from-emerald-800 dark:via-emerald-900 dark:to-teal-950 border-none shadow-[0_20px_50px_rgba(4,47,46,0.6)]">
        <div className="p-6 text-center text-white relative">
          <div className="absolute top-0 right-0 p-4 opacity-20 rotate-12 text-6xl select-none pointer-events-none">✨</div>
          <div className="absolute bottom-0 left-0 p-4 opacity-20 -rotate-12 text-6xl select-none pointer-events-none">🍔</div>
          
          <h2 className="text-3xl font-black tracking-tight mb-6 text-white drop-shadow-md">
            Mom's Kitchen Wrapped
          </h2>
          
          <div className="space-y-4 relative z-10">
            <div className="bg-white/10 rounded-2xl p-4 backdrop-blur-xl border border-white/10 border-t-white/40 shadow-xl drop-shadow-sm">
              <div className="text-4xl font-black drop-shadow-md">{wrappedData.totalMeals}</div>
              <div className="text-sm font-semibold uppercase tracking-wider opacity-90 mt-1">Total Meals Eaten</div>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-white/10 rounded-2xl p-4 backdrop-blur-xl border border-white/10 border-t-white/40 shadow-xl drop-shadow-sm">
                <div className="text-2xl font-black drop-shadow-md">{wrappedData.favoriteMeal}</div>
                <div className="text-[10px] font-semibold uppercase tracking-wider opacity-90 mt-1">Favorite Meal</div>
              </div>
              <div className="bg-white/10 rounded-2xl p-4 backdrop-blur-xl border border-white/10 border-t-white/40 shadow-xl drop-shadow-sm">
                <div className="text-2xl font-black drop-shadow-md">{wrappedData.uniqueDays}</div>
                <div className="text-[10px] font-semibold uppercase tracking-wider opacity-90 mt-1">Days Visited</div>
              </div>
            </div>
            
            <div className="bg-white/20 rounded-2xl p-5 backdrop-blur-xl border border-white/20 border-t-white/50 shadow-2xl mt-2 drop-shadow-md">
              <div className="text-xs uppercase tracking-widest font-bold opacity-90 mb-1">Estimated Savings</div>
              <div className="text-4xl font-black text-emerald-50 drop-shadow-lg">
                ₹{wrappedData.savings.toLocaleString('en-IN')}
              </div>
              <div className="text-xs opacity-80 mt-2 font-medium">Compared to eating out every meal!</div>
            </div>
          </div>
          
          <p className="text-xs text-white/70 mt-6 font-medium">Thanks for being a great messmate! 🎉</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}

