import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { membersApi, configApi, reportsApi, usageApi, renewalsApi } from "@/lib/messmate/api";
import { useAuth } from "@/lib/messmate/auth";
import { StatCard } from "@/components/messmate/StatCard";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { ViewMemberDialog, RenewMemberDialog } from "@/components/messmate/MemberAdminDialogs";
import type { Member } from "@/lib/messmate/types";
import {
  Users,
  CreditCard,
  AlertTriangle,
  IndianRupee,
  UtensilsCrossed,
  RefreshCw,
  UserPlus,
  Repeat,
  Clock,
  Coins,
} from "lucide-react";
import {
  todayISO,
  daysRemaining,
  formatINR,
  formatDate,
  isWithinWindow,
  formatTime12h,
} from "@/lib/messmate/dateHelpers";
import { PlanBadge } from "@/components/messmate/PlanBadge";
import { toast } from "sonner";
import { useIsMobile } from "@/hooks/use-mobile";
import { GhostLoader } from "@/components/messmate/GhostLoader";

export const Route = createFileRoute("/admin/")({
  head: () => ({ meta: [{ title: "Dashboard - Mom's Kitchen Admin" }] }),
  component: AdminDashboard,
});

function AdminDashboard() {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const qc = useQueryClient();
  const overviewQ = useQuery({
    queryKey: ["reports", "overview"],
    queryFn: () => reportsApi.overview(),
  });
  const windowsQ = useQuery({ queryKey: ["windows"], queryFn: () => configApi.listWindows() });
  const summaryQ = useQuery({
    queryKey: ["usage", "summary"],
    queryFn: () => usageApi.summaryToday(),
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });
  const expiringQ = useQuery({
    queryKey: ["reports", "expiring", 3],
    queryFn: () => reportsApi.expiring(3),
  });
  const statsQ = useQuery({
    queryKey: ["reports", "daily-stats"],
    queryFn: () => reportsApi.getDailyStats(),
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });
  const pendingCountQ = useQuery({
    queryKey: ["admin-pending-renewals-count"],
    queryFn: () => renewalsApi.getPendingCount(),
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });


  const [viewingList, setViewingList] = useState<{ title: string; members: Member[] } | null>(null);

  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>("default");

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setNotificationPermission(Notification.permission);
    }
  }, []);
  const [showPushBanner, setShowPushBanner] = useState(false);
  const authUser = useAuth((s) => s.user);

  useEffect(() => {
    if (typeof window === "undefined" || !("Notification" in window) || !authUser) return;
    const isDismissed = localStorage.getItem(`messmate:dismiss-push-banner:${authUser.id}`);
    if (Notification.permission === "default" && !isDismissed) {
      setShowPushBanner(true);
    }
  }, [authUser]);

  const plansQ = useQuery({ queryKey: ["plans"], queryFn: () => configApi.listPlans() });

  const [viewingMember, setViewingMember] = useState<Member | null>(null);
  const [renewingMember, setRenewingMember] = useState<Member | null>(null);

  const windows = windowsQ.data ?? [];
  const summary = summaryQ.data ?? { Breakfast: 0, Lunch: 0, Dinner: 0, total: 0 };
  const stats = statsQ.data ?? {
    new_members: 0,
    renewed_members: 0,
    expired_members: 0,
    collection: 0,
    new_list: [],
    renewed_list: [],
    expired_list: [],
  };
  const expiringSoon = (expiringQ.data ?? []).sort(
    (a, b) => daysRemaining(a.subscription.endDate) - daysRemaining(b.subscription.endDate),
  );
  const pendingCount = pendingCountQ.data?.count || 0;
  const today = todayISO();

  if (overviewQ.isLoading) {
    return <GhostLoader size="fullscreen" />;
  }

  return (
    <div className="space-y-6 p-6 md:p-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">Dashboard</h1>
          <p className="text-sm text-muted-foreground">{formatDate(today)} · Live overview</p>
        </div>
        <Button asChild className="gap-2 shadow-sm font-semibold">
          <Link to="/admin/members">
            <Users className="h-4 w-4" />
            <span>All Members</span>
            {overviewQ.data?.totalMembers ? (
              <span className="ml-0.5 rounded-full bg-primary-foreground/20 px-2 py-0.5 text-xs">
                {overviewQ.data.totalMembers}
              </span>
            ) : null}
          </Link>
        </Button>
      </header>

      {/* Enable Push Notifications Banner (User-gesture permission request) */}
      {showPushBanner && (
        <Card className="p-4 border-indigo-200 dark:border-indigo-950/40 bg-gradient-to-r from-indigo-50/30 to-violet-50/30 dark:from-indigo-950/5 dark:to-violet-950/5 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <span className="text-xl shrink-0">🔔</span>
              <div className="min-w-0 flex-1">
                <h3 className="font-bold text-sm sm:text-base text-foreground leading-snug">
                  Enable Web Push Notifications
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Receive instant alerts for new feedback submissions and guest pass approval requests.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
              <button
                type="button"
                onClick={() => {
                  if (authUser) {
                    localStorage.setItem(`messmate:dismiss-push-banner:${authUser.id}`, "true");
                  }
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

      <div className="space-y-4">
        <h3 className="text-sm font-bold uppercase tracking-widest text-muted-foreground/80 pl-1">
          Today's Summary (IST)
        </h3>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-5">
          <div
            className="cursor-pointer transition-transform hover:scale-[1.02]"
            onClick={() => setViewingList({ title: "New Joins Today", members: stats.new_list })}
          >
            <StatCard
              icon={UserPlus}
              label="New Joins"
              value={stats.new_members}
              accent="primary"
            />
          </div>
          <div
            className="cursor-pointer transition-transform hover:scale-[1.02]"
            onClick={() => setViewingList({ title: "Renewals Today", members: stats.renewed_list })}
          >
            <StatCard
              icon={Repeat}
              label="Renewals"
              value={stats.renewed_members}
              accent="success"
            />
          </div>
          <div
            className="cursor-pointer transition-transform hover:scale-[1.02]"
            onClick={() => setViewingList({ title: "Expired Today", members: stats.expired_list })}
          >
            <StatCard
              icon={Clock}
              label="Expired Today"
              value={stats.expired_members}
              accent="destructive"
            />
          </div>
          <div
            className="cursor-pointer transition-transform hover:scale-[1.02]"
            onClick={() => navigate({ to: "/admin/renewals" })}
          >
            <StatCard
              icon={RefreshCw}
              label="Pending Requests"
              value={pendingCount}
              accent={pendingCount > 0 ? "destructive" : undefined}
            />
          </div>
          <StatCard
            icon={Coins}
            label="Today's Collection"
            value={formatINR(stats.collection)}
            accent="success"
          />
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-display text-lg font-bold">Expiring Soon</h3>
            <Badge variant="secondary">{expiringSoon.length} members</Badge>
          </div>
          {expiringSoon.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No plans expiring in the next 3 days.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                <div className="rounded-lg border bg-destructive/10 p-2 flex flex-col items-center justify-center">
                  <div className="text-[10px] sm:text-xs font-semibold text-destructive uppercase tracking-tighter sm:tracking-normal flex flex-col items-center gap-0.5">
                    <span className="text-xs sm:text-sm">🔴</span>
                    <span>Today</span>
                  </div>
                  <div className="text-lg font-bold text-destructive leading-none mt-1">
                    {expiringSoon.filter(m => daysRemaining(m.subscription.endDate) === 0).length}
                  </div>
                </div>
                <div className="rounded-lg border bg-orange-500/10 p-2 flex flex-col items-center justify-center">
                  <div className="text-[10px] sm:text-xs font-semibold text-orange-600 uppercase tracking-tighter sm:tracking-normal flex flex-col items-center gap-0.5">
                    <span className="text-xs sm:text-sm">🟠</span>
                    <span className="hidden sm:inline">Tomorrow</span>
                    <span className="inline sm:hidden">Tmrw</span>
                  </div>
                  <div className="text-lg font-bold text-orange-600 leading-none mt-1">
                    {expiringSoon.filter(m => daysRemaining(m.subscription.endDate) === 1).length}
                  </div>
                </div>
                <div className="rounded-lg border bg-yellow-500/10 p-2 flex flex-col items-center justify-center">
                  <div className="text-[10px] sm:text-xs font-semibold text-yellow-600 uppercase tracking-tighter sm:tracking-normal flex flex-col items-center gap-0.5">
                    <span className="text-xs sm:text-sm">🟡</span>
                    <span className="whitespace-nowrap">2+ Days</span>
                  </div>
                  <div className="text-lg font-bold text-yellow-600 leading-none mt-1">
                    {expiringSoon.filter(m => daysRemaining(m.subscription.endDate) >= 2).length}
                  </div>
                </div>
              </div>

              <div className="space-y-2 max-h-[250px] overflow-y-auto pr-2 styled-scrollbar">
                {expiringSoon.slice(0, 5).map((m) => {
                  const left = daysRemaining(m.subscription.endDate);
                  return (
                    <div
                      key={m.memberId}
                      className="flex items-center justify-between rounded-lg border p-3 cursor-pointer hover:bg-muted/50 transition-colors"
                      onClick={() => setViewingMember(m as Member)}
                    >
                      <div className="flex items-center gap-3">
                        <div className="grid h-9 w-9 place-items-center rounded-full bg-accent text-xs font-bold text-accent-foreground overflow-hidden">
                          {m.photoUrl ? (
                            <img src={m.photoUrl} alt={m.name} className="w-full h-full object-cover" />
                          ) : (
                            m.name
                              .split(" ")
                              .map((n: string) => n[0])
                              .join("")
                          )}
                        </div>
                        <div>
                          <div className="font-medium">
                            {m.name}{" "}
                            <span className="text-xs text-muted-foreground">· {m.memberId}</span>
                          </div>
                          <div className="text-xs text-muted-foreground">
                            <PlanBadge
                              planId={m.subscription.planId}
                              label={m.subscription.planLabel}
                            />
                            <span className="ml-2">
                              expires in{" "}
                              <span className="font-semibold text-warning">
                                {left} day{left === 1 ? "" : "s"}
                              </span>
                            </span>
                          </div>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-primary shrink-0"
                        onClick={(e) => {
                          e.stopPropagation();
                          setRenewingMember(m as Member);
                        }}
                      >
                        <Repeat className="mr-1.5 h-3.5 w-3.5" />
                        Renew
                      </Button>
                    </div>
                  );
                })}
              </div>

              <Button asChild variant="outline" className="w-full mt-2">
                <Link to="/admin/expiring">View All ({expiringSoon.length})</Link>
              </Button>
            </div>
          )}
        </Card>

        <Card className="p-5 lg:col-span-1">
          <h3 className="mb-4 font-display text-lg font-bold">Meal Windows</h3>
          <div className="space-y-2">
            {windows.map((w) => {
              const open = isWithinWindow(new Date(), w);
              const served = summary[w.meal];
              return (
                <div
                  key={w.meal}
                  className="flex items-center justify-between rounded-lg border p-3"
                >
                  <div>
                    <div className="font-semibold">{w.meal}</div>
                    <div className="text-xs text-muted-foreground">
                      {formatTime12h(w.startTime)} – {formatTime12h(w.endTime)}
                    </div>
                  </div>
                  <div className="text-right">
                    <Badge
                      className={
                        open
                          ? "bg-success text-success-foreground"
                          : "bg-muted text-muted-foreground"
                      }
                    >
                      {open ? "OPEN" : "Closed"}
                    </Badge>
                    <div className="mt-1 text-xs text-muted-foreground">{served} served</div>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {viewingList && (
        <StatsDetailDialog
          title={viewingList.title}
          members={viewingList.members}
          onClose={() => setViewingList(null)}
        />
      )}
      {viewingMember && (
        <ViewMemberDialog
          member={viewingMember}
          onClose={() => setViewingMember(null)}
          plans={plansQ.data ?? []}
        />
      )}

      {renewingMember && (
        <RenewMemberDialog
          member={renewingMember}
          plans={plansQ.data ?? []}
          onClose={() => setRenewingMember(null)}
          onSaved={() => {
            qc.invalidateQueries({ queryKey: ["members"] });
            qc.invalidateQueries({ queryKey: ["reports", "expiring"] });
          }}
        />
      )}
    </div>
  );
}

function StatsDetailDialog({
  title,
  members,
  onClose,
}: {
  title: string;
  members: Member[];
  onClose: () => void;
}) {
  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="sm:max-w-xl w-[95vw] max-h-[90vh] rounded-2xl flex flex-col p-0 overflow-hidden">
        <DialogHeader className="p-6 pb-2">
          <div className="flex flex-col items-center text-center">
            <div className="mb-2 rounded-full bg-primary/10 p-3 text-primary">
              <Users className="h-6 w-6" />
            </div>
            <DialogTitle className="font-display text-2xl">{title}</DialogTitle>
            <p className="text-sm text-muted-foreground mt-1">
              Showing {members.length} member{members.length === 1 ? "" : "s"}
            </p>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {members.length === 0 ? (
            <div className="py-20 text-center flex flex-col items-center gap-3">
              <div className="rounded-full bg-muted p-4">
                <Users className="h-8 w-8 text-muted-foreground/50" />
              </div>
              <p className="text-sm font-medium text-muted-foreground">
                No members found for this category today.
              </p>
            </div>
          ) : (
            <div className="grid gap-3">
              {members.slice(0, 100).map((m) => (
                <div
                  key={m.memberId}
                  className="flex items-center gap-3 rounded-xl border bg-accent/30 p-3 transition-colors hover:bg-accent/50 overflow-hidden"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-background text-sm font-bold text-primary shadow-sm border">
                      {m.name
                        .split(" ")
                        .map((n) => n[0])
                        .slice(0, 2)
                        .join("")}
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-sm truncate">{m.name}</div>
                      <div className="text-[10px] text-muted-foreground uppercase tracking-widest flex items-center gap-1">
                        {m.memberId} {m.mobile && <span>· {m.mobile}</span>}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0 max-w-[40%]">
                    <PlanBadge planId={m.subscription.planId} label={m.subscription.planLabel} />
                    <div className="mt-1 text-[10px] font-medium text-muted-foreground whitespace-nowrap">
                      Ends {formatDate(m.subscription.endDate)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border-t p-4 bg-muted/30">
          <Button className="w-full" variant="outline" onClick={onClose}>
            Dismiss
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
