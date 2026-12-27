import { PageHeader } from "@/components/admin/PageHeader";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect, useRef, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  CalendarDays,
  CircleUserRound,
  Clock3,
  IndianRupee,
  Moon,
  Repeat,
  Sun,
  Sunrise,
  Users,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import { configApi, reportsApi, usageApi, renewalsApi } from "@/lib/messmate/api";
import type { Member } from "@/lib/messmate/types";
import { formatDate, formatINR, formatTime12h } from "@/lib/messmate/dateHelpers";
import { ViewMemberDialog, RenewMemberDialog } from "@/components/messmate/MemberAdminDialogs";
import { MealTrend } from "@/components/admin/overview/MealTrend";
import { MembershipActivity } from "@/components/admin/overview/MembershipActivity";
import { PushNotice } from "@/components/admin/overview/PushNotice";
import { QueryStatus } from "@/components/admin/overview/QueryStatus";
import "@/components/admin/overview/overview.css";

export const Route = createFileRoute("/admin/")({
  head: () => ({ meta: [{ title: "Dashboard - Mom's Kitchen Admin" }] }),
  component: AdminDashboard,
});

const dateLabel = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});
const serviceClock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const kitchenDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const mealIcons = { Breakfast: Sunrise, Lunch: Sun, Dinner: Moon };

function Metric({
  icon: Icon,
  label,
  value,
  children,
  featured = false,
  attention = false,
}: {
  icon: LucideIcon;
  label: string;
  value: number | string | undefined;
  children: ReactNode;
  featured?: boolean;
  attention?: boolean;
}) {
  return (
    <div className={featured ? "ov-metric ov-featured" : "ov-metric"} data-attention={attention}>
      <h2>
        <Icon size={18} aria-hidden="true" />
        {label}
      </h2>
      <strong className="ov-value">{value ?? "—"}</strong>
      <div className="ov-metric-foot">{children}</div>
    </div>
  );
}

function AdminDashboard() {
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
  const pendingQ = useQuery({
    queryKey: ["admin-pending-renewals-count"],
    queryFn: () => renewalsApi.getPendingCount(),
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });
  const plansQ = useQuery({ queryKey: ["plans"], queryFn: () => configApi.listPlans() });

  const [viewing, setViewing] = useState<Member | null>(null);
  const [renewing, setRenewing] = useState<Member | null>(null);
  const dialogOpener = useRef<HTMLButtonElement | null>(null);
  function viewMember(member: Member, opener: HTMLButtonElement | null) {
    dialogOpener.current = opener;
    setViewing(member);
  }
  function closeMemberDialog() {
    setViewing(null);
    setRenewing(null);
    requestAnimationFrame(() => dialogOpener.current?.focus({ preventScroll: true }));
  }
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const update = () => setNow(new Date());
    const timer = window.setInterval(update, 30_000);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  const clock = serviceClock.format(now);
  const overview = overviewQ.data,
    summary = summaryQ.data,
    stats = statsQ.data,
    pending = pendingQ.data?.count;
  const today = kitchenDay.format(now);
  const expiring = expiringQ.data
    ?.map((member) => {
      // The API can serialize a database DATE as midnight in the kitchen's time zone.
      const end = member.subscription.endDate;
      const day = end.length === 10 ? end : kitchenDay.format(new Date(end));
      return { member, day, left: (Date.parse(day) - Date.parse(today)) / 86_400_000 };
    })
    .sort((a, b) => a.left - b.left);
  return (
    <div className="ov-dashboard">
      <PageHeader
        overview
        title="Dashboard overview"
        description={
          <>
            <CalendarDays size={15} aria-hidden="true" />
            {dateLabel.format(now)} · IST
          </>
        }
        actions={
          <>
            <Link className="ov-outline" to="/admin/reports">
              View reports
            </Link>
            <Link className="ov-primary" to="/admin/members">
              <Users size={16} />
              All members
            </Link>
          </>
        }
      />
      <section className="ov-kpis" aria-label="Operational summary">
        <Metric
          featured
          icon={CircleUserRound}
          label="Active paid members"
          value={overview?.activePaid}
        >
          {overview && <span>of {overview.totalMembers} total members</span>}
          <QueryStatus query={overviewQ} label="Member totals" />
        </Metric>
        <Metric icon={Utensils} label="Meals served today" value={summary?.total}>
          {summary && (
            <a className="ov-link" href="#ov-windows">
              Service windows <ArrowRight size={14} />
            </a>
          )}
          <QueryStatus query={summaryQ} label="Meal totals" />
        </Metric>
        <Metric
          icon={IndianRupee}
          label="Today’s collection"
          value={stats && formatINR(stats.collection)}
        >
          {stats && (
            <Link className="ov-link" to="/admin/finance">
              View finance <ArrowRight size={14} />
            </Link>
          )}
          <QueryStatus query={statsQ} label="Collection" />
        </Metric>
        <Metric
          icon={Repeat}
          label="Pending renewals"
          value={pending}
          attention={pending !== undefined && pending > 0}
        >
          <Link className="ov-link" to="/admin/renewals">
            {pending === 0 ? "View requests" : "Review requests"} <ArrowRight size={14} />
          </Link>
          <QueryStatus query={pendingQ} label="Renewal count" />
        </Metric>
      </section>

      <div className="ov-service-grid">
        <MealTrend />
        <section className="ov-panel" aria-labelledby="ov-windows">
          <header className="ov-panel-head">
            <div>
              <h2 id="ov-windows">Meal service</h2>
              <p>Today’s kitchen windows · IST</p>
            </div>
          </header>
          <QueryStatus query={windowsQ} label="Meal windows" />
          {windowsQ.data &&
            (windowsQ.data.length ? (
              <ul className="ov-list ov-windows">
                {windowsQ.data.map((w) => {
                  const Icon = mealIcons[w.meal];
                  const open = clock >= w.startTime.slice(0, 5) && clock <= w.endTime.slice(0, 5);
                  return (
                    <li key={w.meal}>
                      <div className="ov-meal-row">
                        <span className="ov-meal-icon">
                          <Icon size={20} />
                        </span>
                        <div>
                          <strong>{w.meal}</strong>
                          <small>
                            {formatTime12h(w.startTime)} – {formatTime12h(w.endTime)}
                          </small>
                        </div>
                        <div className="ov-meal-status">
                          {!windowsQ.isError && !windowsQ.isPaused && (
                            <span data-open={open}>{open ? "Open" : "Closed"}</span>
                          )}
                          {summary && <small>{summary[w.meal]} served</small>}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="ov-empty">No meal windows configured.</p>
            ))}
          {windowsQ.data?.length ? <QueryStatus query={summaryQ} label="Serving counts" /> : null}
          <Link className="ov-link ov-panel-action" to="/admin/menu">
            Menu planner <ArrowRight size={15} />
          </Link>
        </section>
      </div>

      <div className="ov-work-grid">
        <section className="ov-panel" aria-labelledby="ov-expiring">
          <header className="ov-panel-head">
            <div>
              <h2 id="ov-expiring">Expiring memberships</h2>
              <p>Today and the next three days</p>
            </div>
            <Link className="ov-link" to="/admin/expiring">
              View all <ArrowRight size={15} />
            </Link>
          </header>
          <QueryStatus query={expiringQ} label="Expiring memberships" />
          {expiring && (
            <>
              <dl className="ov-expiry-counts">
                {["Today", "Tomorrow", "2–3 days"].map((label, i) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{expiring.filter(({ left }) => Math.min(2, left) === i).length}</dd>
                  </div>
                ))}
              </dl>
              {expiring.length ? (
                <>
                  <ul className="ov-list">
                    {expiring.slice(0, 5).map(({ member: m, day }) => (
                      <li className="ov-expiry-row" key={m.memberId}>
                        <button
                          type="button"
                          className="ov-person"
                          onClick={(e) => viewMember(m, e.currentTarget)}
                        >
                          <span className="ov-avatar">
                            {m.photoUrl ? (
                              <img src={m.photoUrl} alt="" width={36} height={36} />
                            ) : (
                              m.name
                                .trim()
                                .split(/\s+/)
                                .slice(0, 2)
                                .map((n) => n[0])
                                .join("")
                            )}
                          </span>
                          <span>
                            <strong>{m.name}</strong>
                            <small>
                              {m.memberId} · {m.subscription.planLabel}
                            </small>
                          </span>
                        </button>
                        <span className="ov-expiry-date">
                          <Clock3 size={13} />
                          {formatDate(day)}
                        </span>
                        <button
                          className="ov-outline"
                          disabled={!plansQ.data?.length}
                          aria-label={`Renew ${m.name}`}
                          onClick={(e) => {
                            dialogOpener.current = e.currentTarget;
                            setRenewing(m);
                          }}
                        >
                          Renew
                        </button>
                      </li>
                    ))}
                  </ul>
                  <QueryStatus query={plansQ} label="Renewal plans" />
                  {plansQ.data?.length === 0 && (
                    <p className="ov-empty">No plans available for renewal.</p>
                  )}
                </>
              ) : (
                <p className="ov-empty">No memberships expire in this window.</p>
              )}
            </>
          )}
        </section>
        <MembershipActivity query={statsQ} onView={viewMember} />
        <PushNotice />
      </div>
      {viewing && (
        <ViewMemberDialog member={viewing} plans={plansQ.data ?? []} onClose={closeMemberDialog} />
      )}
      {renewing && (
        <RenewMemberDialog
          member={renewing}
          plans={plansQ.data ?? []}
          onClose={closeMemberDialog}
          onSaved={() => {
            qc.invalidateQueries({ queryKey: ["members"] });
            qc.invalidateQueries({ queryKey: ["reports", "expiring"] });
          }}
        />
      )}
    </div>
  );
}
