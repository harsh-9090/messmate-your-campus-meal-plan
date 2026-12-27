import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { Suspense, lazy, useEffect, useState, useMemo, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/messmate/auth";
import {
  membersApi,
  scanApi,
  configApi,
  menusApi,
  notificationsApi,
  skipsApi,
  ratingsApi,
  guestPassesApi,
  renewalsApi,
  memberBootstrapApi,
} from "@/lib/messmate/api";
import { cn } from "@/lib/utils";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Bell, Loader2, Sparkles, Star, Cake } from "lucide-react";
import { daysRemaining, todayISO, addDaysISO, formatDate } from "@/lib/messmate/dateHelpers";
import type { Meal, DashboardNotification, UnratedMeal } from "@/lib/messmate/types";
import { StudentShell } from "@/components/student/StudentShell";
import {
  StudentCard,
  StudentInlineNotice,
  StudentPageHeader,
  StudentShellSkeleton,
  StudentStatusPill,
} from "@/components/student/StudentPrimitives";
import { isStudentView, type StudentView } from "@/components/student/navigation";
import { DigitalMembershipCard } from "@/components/student/home/DigitalMembershipCard";
import { MembershipOverview } from "@/components/student/home/MembershipOverview";
import { WhatsCookingSection } from "@/components/student/home/WhatsCookingSection";
import { QuickActionsGrid } from "@/components/student/home/QuickActionsGrid";
import { RecentActivityList } from "@/components/student/home/RecentActivityList";
import { StudentMealPass } from "@/components/student/pass/StudentMealPass";
import { GuestPassesCard } from "@/components/student/pass/GuestPassesCard";
import { MealsAndScheduleSection } from "@/components/student/meals/MealsAndScheduleSection";
import { MealHistorySection } from "@/components/student/history/MealHistorySection";
import { MembershipExperience } from "@/components/student/membership/MembershipExperience";
import { ProfileHeaderCard } from "@/components/student/profile/ProfileHeaderCard";
import { PersonalInfoSection } from "@/components/student/profile/PersonalInfoSection";
import { AccountSettingsSection } from "@/components/student/profile/AccountSettingsSection";
import {
  evaluateMealSchedule,
  getISTDisplayDate,
  getISTTodayISO,
  useKitchenMinute,
} from "@/components/student/home/istClock";

const EmailVerificationPanel = lazy(() =>
  import("@/components/auth/EmailVerificationPanel").then((m) => ({
    default: m.EmailVerificationPanel,
  })),
);

const formatHolidayDate = (n: DashboardNotification) => {
  try {
    const dateStr = n.holidayDate || "";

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
      return `Closed today${mealSuffix}`;
    }
    const [year, month, day] = dateStr.split("-").map(Number);
    const date = new Date(year, month - 1, day);
    const dayNum = date.getDate();
    const monthName = date.toLocaleString("en-IN", { month: "long" });

    let suffix = "th";
    if (dayNum === 1 || dayNum === 21 || dayNum === 31) suffix = "st";
    else if (dayNum === 2 || dayNum === 22) suffix = "nd";
    else if (dayNum === 3 || dayNum === 23) suffix = "rd";

    return `Closed ${dayNum}${suffix} ${monthName}${mealSuffix}`;
  } catch {
    return `Mess is Closed: ${n.holidayDate}`;
  }
};

interface MemberSearchParams {
  view?: StudentView;
}

export const Route = createFileRoute("/member/")({
  validateSearch: (search: Record<string, unknown>): MemberSearchParams => {
    const v = search.view;
    if (isStudentView(v)) return { view: v };
    return {};
  },
  head: () => ({
    meta: [
      { title: "My Meals - Mom's Kitchen" },
      {
        name: "description",
        content: "Your digital QR dining pass, daily menu, meal pauses, and membership status.",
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
        const saved = localStorage.getItem(
          `messmate:dismissed-feedback:${memberId}:${m.date}:${m.meal}`,
        );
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
      localStorage.setItem(
        `messmate:dismissed-feedback:${memberId}:${current.date}:${current.meal}`,
        "true",
      );
    }
    setDismissedKeys((prev) => [...prev, key]);
    setIsExpanded(false);
  };

  if (!isExpanded) {
    return (
      <StudentCard variant="mint" className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-sm font-bold text-foreground sm:text-base">
                How was your {current.meal}?
              </h2>
              <StudentStatusPill tone="pending" label="Feedback" showIcon={false} />
            </div>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              Served {formatDate(current.date)} · {current.items.join(", ")}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2 self-end sm:self-auto">
            <button type="button" onClick={handleSkip} className="stu-btn stu-btn-secondary">
              Skip
            </button>
            <button
              type="button"
              onClick={() => setIsExpanded(true)}
              className="stu-btn stu-btn-primary"
            >
              Rate now
            </button>
          </div>
        </div>
      </StudentCard>
    );
  }

  return (
    <StudentCard variant="mint" className="p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div>
          <h2 className="font-display text-base font-bold text-foreground">
            Rate your {current.meal}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Served on {formatDate(current.date)}
          </p>
        </div>
        {activeMeals.length > 1 && (
          <StudentStatusPill
            tone="neutral"
            label={`+${activeMeals.length - 1} more pending`}
            showIcon={false}
          />
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Dish ratings
            </div>
            {current.items.map((item, itemIdx) => {
              const curRating = ratings[item] || 5;
              return (
                <div
                  key={`${item}-${itemIdx}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card px-3 py-2"
                >
                  <span className="text-sm font-semibold pr-2">{item}</span>
                  <div className="flex items-center" role="group" aria-label={`Rate ${item}`}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        aria-label={`Rate ${item} ${star} out of 5`}
                        aria-pressed={star <= curRating}
                        onClick={() => setRatings((prev) => ({ ...prev, [item]: star }))}
                        className="inline-flex h-10 w-9 items-center justify-center rounded-lg bg-transparent border-0 cursor-pointer transition-transform hover:scale-110"
                      >
                        <Star
                          className={cn(
                            "h-5 w-5 transition-colors",
                            star <= curRating
                              ? "fill-amber-400 text-amber-400"
                              : "text-muted-foreground/35",
                          )}
                          aria-hidden="true"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-col justify-between space-y-3">
            <div className="space-y-1.5">
              <Label
                htmlFor="stu-feedback-notes"
                className="text-xs font-bold uppercase tracking-wider text-muted-foreground"
              >
                Comments (optional)
              </Label>
              <textarea
                id="stu-feedback-notes"
                placeholder="What hit the spot? Any suggestions for the kitchen?"
                className="stu-input min-h-[104px] resize-none py-2.5 text-sm"
                value={comments}
                onChange={(e) => setComments(e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
              <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-xs font-semibold text-muted-foreground select-none">
                <input
                  type="checkbox"
                  checked={isAnonymous}
                  onChange={(e) => setIsAnonymous(e.target.checked)}
                  className="h-4 w-4 rounded border-input accent-[#123D29]"
                />
                Submit anonymously
              </label>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsExpanded(false)}
                  className="stu-btn stu-btn-ghost text-xs px-3"
                >
                  Collapse
                </button>
                <button
                  type="button"
                  onClick={handleSkip}
                  className="stu-btn stu-btn-secondary text-xs px-3"
                >
                  Skip meal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="stu-btn stu-btn-primary text-xs px-4"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      Sending…
                    </>
                  ) : (
                    "Submit"
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </form>
    </StudentCard>
  );
}

function MemberPortal() {
  const authUser = useAuth((s) => s.user);
  const _hasHydrated = useAuth((s) => s._hasHydrated);
  const logout = useAuth((s) => s.logout);
  const navigate = useNavigate();
  const search = Route.useSearch();
  const activeView: StudentView = search.view ?? "home";

  const setActiveView = (view: StudentView) => {
    navigate({
      to: "/member",
      search: view === "home" ? {} : { view },
      replace: false,
    });
  };

  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );
  const [, setNotificationPermission] = useState<NotificationPermission>(
    typeof window !== "undefined" && "Notification" in window ? Notification.permission : "default",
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
  const [showRenewalDialog, setShowRenewalDialog] = useState(false);

  const qc = useQueryClient();

  // Single-request bootstrap hydrates all home queries & QR tokens (saves 10+ HTTP calls per load)
  const bootstrapQ = useQuery({
    queryKey: ["member-bootstrap", authUser?.id, todayStr],
    queryFn: async () => {
      const data = await memberBootstrapApi.get();
      const uid = authUser!.id;
      qc.setQueryData(["member", uid], data.member);
      qc.setQueryData(["windows"], data.windows);
      qc.setQueryData(["brand-config"], data.brandConfig);
      qc.setQueryData(["menus", "day", data.date], data.menus);
      qc.setQueryData(["notifications-active"], data.notifications);
      qc.setQueryData(["my-skips"], data.skips);
      qc.setQueryData(["my-logs"], data.recentLogs);
      qc.setQueryData(["unrated-meals"], data.unratedMeals);
      qc.setQueryData(["renewal-request"], data.pendingRenewal);
      qc.setQueryData(["my-wrapped", uid], data.wrapped);
      if (data.qr?.status === 200 && data.qr.data) {
        qc.setQueryData(["qr-token-daily", uid], data.qr.data);
        if (typeof window !== "undefined") {
          localStorage.setItem(
            `messmate:today:qr_tokens:${uid}`,
            JSON.stringify({ date: data.date, data: data.qr.data }),
          );
        }
      }
      return data;
    },
    enabled: !!authUser,
    staleTime: 5 * 60_000,
    retry: 1,
  });
  const bootstrapReady = !bootstrapQ.isPending;

  const meQ = useQuery({
    queryKey: ["member", authUser?.id],
    queryFn: () => membersApi.get(authUser!.id),
    enabled: !!authUser && bootstrapReady,
    staleTime: 5 * 60_000,
  });

  const memberDob = meQ.data?.dob;
  const isBirthday = useMemo(() => {
    if (!memberDob) return false;
    try {
      const today = new Date();
      const parts = memberDob.split("-");
      if (parts.length === 3) {
        const [, month, day] = parts;
        return (
          today.getMonth() + 1 === parseInt(month, 10) && today.getDate() === parseInt(day, 10)
        );
      }
      const birthDate = new Date(memberDob);
      return today.getMonth() === birthDate.getMonth() && today.getDate() === birthDate.getDate();
    } catch {
      return false;
    }
  }, [memberDob]);

  const confettiFiredRef = useRef(false);
  useEffect(() => {
    if (!isBirthday || confettiFiredRef.current || typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const key = `messmate:bday-confetti:${todayStr}`;
    if (sessionStorage.getItem(key)) return;
    confettiFiredRef.current = true;
    sessionStorage.setItem(key, "1");
    const timer = setTimeout(() => {
      import("canvas-confetti").then(({ default: confetti }) => {
        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 },
          colors: ["#123D29", "#F5DF83", "#E4F2DF", "#1B5038"],
        });
      });
    }, 500);
    return () => clearTimeout(timer);
  }, [isBirthday, todayStr]);

  const windowsQ = useQuery({
    queryKey: ["windows"],
    queryFn: () => configApi.listWindows(),
    enabled: !!authUser && bootstrapReady,
    staleTime: 1000 * 60 * 60,
  });
  const brandConfigQ = useQuery({
    queryKey: ["brand-config"],
    queryFn: () => configApi.getBrandConfig(),
    enabled: !!authUser && bootstrapReady,
    staleTime: 1000 * 60 * 60,
    retry: 1,
  });
  const istMinute = useKitchenMinute(isOnline);
  const wrappedQ = useQuery({
    queryKey: ["my-wrapped", authUser?.id],
    queryFn: () => membersApi.getMyWrapped(authUser!.id),
    enabled: !!authUser && bootstrapReady,
    staleTime: 1000 * 60 * 60,
  });
  const logsQ = useQuery({
    queryKey: ["my-logs"],
    queryFn: () => scanApi.logs({ limit: 14 }),
    enabled: !!authUser && bootstrapReady,
    staleTime: 60_000,
  });
  const menusQ = useQuery({
    queryKey: ["menus", "day", todayStr],
    queryFn: () => menusApi.list({ date: todayStr }),
    enabled: !!authUser && bootstrapReady,
    staleTime: 1000 * 60 * 15,
  });
  const notificationsQ = useQuery({
    queryKey: ["notifications-active"],
    queryFn: () => notificationsApi.list(),
    enabled: !!authUser && bootstrapReady,
    staleTime: 1000 * 60 * 5,
  });
  const skipsQ = useQuery({
    queryKey: ["my-skips"],
    queryFn: () => skipsApi.listMySkips(todayStr, addDaysISO(todayISO(), 30)),
    enabled: !!authUser && bootstrapReady,
    staleTime: 1000 * 60 * 5,
  });
  const myPassesQ = useQuery({
    queryKey: ["my-guest-passes"],
    queryFn: () => guestPassesApi.myPasses(),
    enabled: !!authUser && activeView === "pass",
    staleTime: 1000 * 60 * 5,
  });
  const unratedQ = useQuery({
    queryKey: ["unrated-meals"],
    queryFn: () => ratingsApi.getUnrated(),
    enabled: !!authUser && bootstrapReady,
    staleTime: 1000 * 60 * 5,
  });
  const renewalReqQ = useQuery({
    queryKey: ["renewal-request"],
    queryFn: () => renewalsApi.getMyRequest(),
    enabled: !!authUser && bootstrapReady,
    staleTime: 1000 * 60 * 5,
  });
  const plansQ = useQuery({
    queryKey: ["plans"],
    queryFn: () => configApi.listPlans(),
    enabled: !!authUser && (activeView === "profile" || showRenewalDialog),
    staleTime: 1000 * 60 * 60,
  });

  const createGuestPassM = useMutation({
    mutationFn: (args: { guestName?: string; date: string; meal: Meal }) =>
      guestPassesApi.create(args),
    onSuccess: () => {
      toast.success("Guest pass requested! Please pay at the counter to activate.");
      qc.invalidateQueries({ queryKey: ["my-guest-passes"] });
    },
    onError: (err: unknown) => {
      toast.error(err instanceof Error ? err.message : "Failed to request guest pass");
    },
  });

  const createRenewalM = useMutation({
    mutationFn: (data: { planId: string; startDate: string }) => renewalsApi.create(data),
    onSuccess: () => {
      toast.success("Renewal request sent to admin!");
      qc.invalidateQueries({ queryKey: ["renewal-request"] });
    },
    onError: (err: unknown) => {
      toast.error(err instanceof Error ? err.message : "Failed to submit request");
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
    onError: (err: unknown) => {
      toast.error(err instanceof Error ? err.message : "Failed to submit feedback");
    },
  });

  useEffect(() => {
    if (!_hasHydrated) return;
    if (!authUser || authUser.role !== "member") navigate({ to: "/login" });
  }, [_hasHydrated, authUser, navigate]);

  if (!_hasHydrated || !authUser) return null;

  if (meQ.isLoading) {
    return <StudentShellSkeleton />;
  }

  if (meQ.isError || !meQ.data) {
    return (
      <div className="mk-student grid min-h-screen place-items-center p-6">
        <StudentCard className="w-full max-w-sm text-center space-y-3 p-6">
          <h1 className="font-display text-xl font-bold text-foreground">
            Couldn&apos;t load your profile
          </h1>
          <p className="text-sm text-muted-foreground">
            Please check your connection and try again.
          </p>
          <div className="flex items-center justify-center gap-2 pt-2">
            <button type="button" className="stu-btn stu-btn-primary" onClick={() => meQ.refetch()}>
              Retry
            </button>
            <Link
              to="/login"
              className="stu-btn stu-btn-secondary"
              onClick={() => {
                logout();
              }}
            >
              Sign out
            </Link>
          </div>
        </StudentCard>
      </div>
    );
  }

  const me = meQ.data;

  if (!me.emailVerified) {
    return (
      <Suspense fallback={<StudentShellSkeleton />}>
        <EmailVerificationPanel member={me} onVerified={() => meQ.refetch()} />
      </Suspense>
    );
  }

  const sub = me.subscription;
  const startsIn = daysRemaining(sub.startDate);
  const isFuturePlan = startsIn > 0;

  const todaysSkips = skipsQ.data
    ? skipsQ.data.filter((s) => s.date === todayStr).map((s) => s.meal)
    : [];
  const isFullySkippedToday =
    sub.meals.length > 0 && sub.meals.every((m) => todaysSkips.includes(m));

  const daysSinceStart = Math.max(0, startsIn * -1);
  const gracePeriod = 3;
  const inGracePeriod = !sub.isPaid && daysSinceStart <= gracePeriod;

  const left = daysRemaining(sub.endDate);
  const expired = left < 0;
  const locked = (!sub.isPaid && !inGracePeriod) || expired;

  const windows = windowsQ.data ?? [];
  const myLogs = logsQ.data ?? [];

  const todaysUsed: Record<Meal, boolean> = { Breakfast: false, Lunch: false, Dinner: false };
  myLogs.forEach((l) => {
    if (l.date === todayStr && l.status === "allowed") todaysUsed[l.meal] = true;
  });

  const menus = menusQ.data ?? [];
  const istToday = getISTTodayISO();
  const istDisplayDate = getISTDisplayDate();
  const istSchedule = evaluateMealSchedule(windows, istMinute, isOnline, windowsQ.isError);
  const activeMeal = istSchedule.reliable ? (istSchedule.current?.meal ?? null) : null;
  const effectiveActiveMeal = activeMeal;
  const mealsUsedToday = sub.meals.filter((m) => todaysUsed[m]).length;
  const notifications = notificationsQ.data ?? [];
  const todayHolidays = notifications.filter(
    (n) => n.type === "holiday" && (n.holidayDate === todayStr || n.holidayDate === istToday),
  );
  const firstName = me.name.trim().split(/\s+/)[0] || me.name;

  const statusMeta = !me.isActive
    ? { tone: "expired" as const, label: "Inactive" }
    : isFuturePlan
      ? { tone: "pending" as const, label: `Starts in ${startsIn}d` }
      : isFullySkippedToday
        ? { tone: "paused" as const, label: "Paused today" }
        : locked
          ? { tone: "expired" as const, label: expired ? "Expired" : "Payment due" }
          : inGracePeriod
            ? { tone: "warning" as const, label: `Grace · ${gracePeriod - daysSinceStart}d` }
            : { tone: "active" as const, label: "Active" };

  return (
    <StudentShell
      member={me}
      activeView={activeView}
      onSelectView={setActiveView}
      isOnline={isOnline}
      notifications={notifications}
      formatHolidayDate={formatHolidayDate}
    >
      {/* ═══════════════ VIEW: HOME ═══════════════ */}
      {activeView === "home" && (
        <div className="space-y-4">
          <StudentPageHeader
            title={`Hey, ${firstName}!`}
            accent={
              isFullySkippedToday
                ? "Meals paused today — enjoy your break."
                : "Good food and good vibes await you."
            }
            subtitle={istDisplayDate}
          />

          {/* Urgent today holiday closure notice */}
          {todayHolidays.map((n) => (
            <StudentInlineNotice
              key={n.id}
              tone="danger"
              title={`${formatHolidayDate(n)} — ${n.title}`}
              description={n.content}
            />
          ))}

          {/* Optional push permission nudge (only on Home, dismissible) */}
          {showPushBanner && (
            <StudentInlineNotice
              tone="info"
              icon={<Bell className="h-4.5 w-4.5" />}
              title="Get meal & kitchen alerts"
              description="Know when guest passes are approved or meal timings change."
              action={
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      localStorage.setItem(`messmate:dismiss-push-banner:${authUser.id}`, "true");
                      setShowPushBanner(false);
                    }}
                    className="stu-btn stu-btn-ghost px-2.5 text-xs"
                  >
                    Later
                  </button>
                  <button
                    type="button"
                    className="stu-btn stu-btn-primary px-3.5 text-xs"
                    onClick={async () => {
                      const { checkAndRegisterPush } = await import("@/lib/messmate/pushHelper");
                      await checkAndRegisterPush();
                      if ("Notification" in window) {
                        setNotificationPermission(Notification.permission);
                        if (Notification.permission === "granted") {
                          setShowPushBanner(false);
                          toast.success("Push notifications enabled!");
                        } else if (Notification.permission === "denied") {
                          setShowPushBanner(false);
                          toast.error(
                            "Notifications blocked. You can enable them in browser settings.",
                          );
                        }
                      }
                    }}
                  >
                    Enable
                  </button>
                </div>
              }
            />
          )}

          {/* Birthday banner (on-brand Butter card) */}
          {isBirthday && (
            <StudentCard variant="butter" className="text-center space-y-2 p-5">
              <Cake className="mx-auto h-7 w-7 text-[#123D29]" aria-hidden="true" />
              <h2 className="font-display text-xl font-bold text-[#123D29]">
                Happy Birthday, {firstName}!
              </h2>
              <p className="mx-auto max-w-md text-sm text-[#123D29]/85">
                Wishing you a great day filled with good company and warm food.
              </p>
              <button
                type="button"
                className="stu-btn stu-btn-primary mt-1"
                onClick={() => {
                  import("canvas-confetti").then(({ default: confetti }) => {
                    confetti({
                      particleCount: 90,
                      spread: 65,
                      origin: { y: 0.6 },
                      colors: ["#123D29", "#F5DF83", "#E4F2DF", "#1B5038"],
                    });
                  });
                }}
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Celebrate
              </button>
            </StudentCard>
          )}

          {/* Feedback prompt (only shown when unrated meals exist) */}
          {unratedQ.data && unratedQ.data.length > 0 && (
            <FeedbackWidget
              memberId={authUser.id}
              unratedMeals={unratedQ.data}
              onSubmit={(payload) => submitRatingM.mutate(payload)}
              isSubmitting={submitRatingM.isPending}
            />
          )}

          {/* Primary Mobile-First Layout / Desktop Bento */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
            {/* Right column on desktop / First on mobile: Digital Membership Card + Overview */}
            <div className="space-y-4 lg:sticky lg:top-[5.25rem] lg:col-span-5 lg:order-2">
              <DigitalMembershipCard
                member={me}
                statusLabel={statusMeta.label}
                todaysUsed={todaysUsed}
                activeMeal={effectiveActiveMeal}
                onOpenPass={() => setActiveView("pass")}
              />

              <MembershipOverview
                sub={sub}
                daysLeft={left}
                mealsUsedToday={mealsUsedToday}
                totalMealsAllTime={wrappedQ.data?.totalMeals}
                pendingRenewal={renewalReqQ.data}
                onRenewClick={() => setActiveView("profile")}
              />
            </div>

            {/* Left column on desktop: What's Cooking? + Quick Actions + Recent Activity */}
            <div className="space-y-4 lg:col-span-7 lg:order-1">
              <WhatsCookingSection
                windows={windows}
                windowsLoading={windowsQ.isLoading}
                windowsFailed={windowsQ.isError}
                menus={menus}
                menusLoading={menusQ.isLoading}
                dietType={sub.dietType}
                todayHolidays={todayHolidays}
                istMinute={istMinute}
                isOnline={isOnline}
                onViewMeals={() => setActiveView("meals")}
              />

              <QuickActionsGrid
                supportPhone={brandConfigQ.data?.contactNumber}
                onNavigate={setActiveView}
                onRenew={() => setActiveView("profile")}
              />

              <RecentActivityList
                logs={myLogs}
                logsLoading={logsQ.isLoading}
                pendingRenewal={renewalReqQ.data}
                guestPasses={myPassesQ.data ?? []}
                onViewHistory={() => setActiveView("history")}
              />
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════ VIEW: MEALS & VACATION ═══════════════ */}
      {activeView === "meals" && (
        <div className="space-y-4">
          <StudentPageHeader
            title="Meals & pauses"
            subtitle="Browse this week's menu, skip upcoming meals, or plan a vacation pause."
          />

          <MealsAndScheduleSection
            sub={sub}
            windows={windows}
            holidays={notifications}
            skips={skipsQ.data ?? []}
            skipsLoading={skipsQ.isLoading}
            skipsError={skipsQ.isError}
            onRetrySkips={() => skipsQ.refetch()}
            activeMeal={effectiveActiveMeal}
          />
        </div>
      )}

      {/* ═══════════════ VIEW: MY PASS (QR + GUEST PASSES) ═══════════════ */}
      {activeView === "pass" && (
        <div className="space-y-4">
          <StudentPageHeader
            title="My dining pass"
            subtitle="Show this QR code at the counter during your meal window."
          />

          {!expired && left <= 3 && sub.isPaid && (
            <StudentInlineNotice
              tone="warning"
              title={`Plan expires ${left === 0 ? "today" : `in ${left} day${left === 1 ? "" : "s"}`}`}
              description="Request a renewal early to keep your meals uninterrupted."
              action={
                <button
                  type="button"
                  className="stu-btn stu-btn-primary px-3.5 text-xs"
                  onClick={() => setActiveView("profile")}
                >
                  Renew
                </button>
              }
            />
          )}

          {todayHolidays.map((n) => (
            <StudentInlineNotice
              key={n.id}
              tone="danger"
              title={`${formatHolidayDate(n)} — ${n.title}`}
              description={n.content}
            />
          ))}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
            {/* Digital Wallet Meal Pass Card */}
            <div className="lg:col-span-6">
              <StudentMealPass
                member={me}
                windows={windows}
                statusMeta={statusMeta}
                startsIn={startsIn}
                isFuturePlan={isFuturePlan}
                expired={expired}
                locked={locked}
                inGracePeriod={inGracePeriod}
                graceDaysLeft={Math.max(0, gracePeriod - daysSinceStart)}
                isFullySkippedToday={isFullySkippedToday}
                onRenewClick={() => setActiveView("profile")}
              />
            </div>

            {/* Guest Passes */}
            <div className="lg:col-span-6">
              <GuestPassesCard
                passes={myPassesQ.data}
                isLoading={myPassesQ.isLoading}
                isError={myPassesQ.isError}
                onRetry={() => myPassesQ.refetch()}
                windows={windows}
                todayStr={todayStr}
                onCreatePass={(payload, onSuccess) =>
                  createGuestPassM.mutate(payload, { onSuccess })
                }
                isCreating={createGuestPassM.isPending}
              />
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════ VIEW: HISTORY ═══════════════ */}
      {activeView === "history" && (
        <div className="space-y-4">
          <StudentPageHeader
            title="Meal history"
            subtitle="Your meal check-in timeline, 30-day usage, and dining stats."
          />

          <MealHistorySection memberId={me.memberId} wrappedData={wrappedQ.data} />
        </div>
      )}

      {/* ═══════════════ VIEW: PROFILE & PLAN ═══════════════ */}
      {activeView === "profile" && (
        <div className="space-y-4">
          <StudentPageHeader
            title="Profile & account"
            subtitle="Your verified details, membership plan, and preferences."
          />

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
            {/* Editorial Full-Width Profile Header */}
            <div className="order-1 lg:col-span-12">
              <ProfileHeaderCard
                member={me}
                statusMeta={statusMeta}
                onOpenPass={() => setActiveView("pass")}
              />
            </div>

            {/* Personal Info + Settings (Left column on desktop, below Membership on mobile) */}
            <div className="order-3 space-y-4 lg:order-2 lg:col-span-6">
              <PersonalInfoSection member={me} brandConfig={brandConfigQ.data} />

              <AccountSettingsSection
                sub={sub}
                brandConfig={brandConfigQ.data}
                onOpenRenewal={() => {
                  if (renewalReqQ.data) {
                    toast.info("You already have a pending renewal request.");
                    return;
                  }
                  setShowRenewalDialog(true);
                }}
                onSignOut={async () => {
                  await logout();
                  await navigate({ to: "/login" });
                }}
              />
            </div>

            {/* Membership & Renewal (Right column on desktop, right after header on mobile — single mount) */}
            <div className="order-2 lg:order-3 lg:sticky lg:top-[5.25rem] lg:col-span-6">
              <MembershipExperience
                sub={sub}
                isActive={me.isActive}
                daysLeft={left}
                startsIn={startsIn}
                isFuturePlan={isFuturePlan}
                expired={expired}
                inGracePeriod={inGracePeriod}
                graceDaysLeft={Math.max(0, gracePeriod - daysSinceStart)}
                todaysUsed={todaysUsed}
                todaysSkips={todaysSkips}
                todayStr={todayStr}
                plans={plansQ.data}
                plansLoading={plansQ.isLoading}
                plansError={plansQ.isError}
                onRetryPlans={() => plansQ.refetch()}
                pendingRenewal={renewalReqQ.data}
                onSubmitRenewal={(payload, onDone) =>
                  createRenewalM.mutate(payload, { onSuccess: onDone })
                }
                isSubmittingRenewal={createRenewalM.isPending}
                wrappedData={wrappedQ.data}
                brandConfig={brandConfigQ.data}
                showRenewalDialog={showRenewalDialog}
                setShowRenewalDialog={setShowRenewalDialog}
              />
            </div>
          </div>
        </div>
      )}
    </StudentShell>
  );
}
