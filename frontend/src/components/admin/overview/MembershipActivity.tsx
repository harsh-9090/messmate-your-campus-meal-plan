import { useState, useRef } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import { ChevronRight, UserPlus, Repeat, CalendarClock } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { reportsApi } from "@/lib/messmate/api";
import type { Member } from "@/lib/messmate/types";
import { formatDate } from "@/lib/messmate/dateHelpers";
import { QueryStatus } from "./QueryStatus";

const categories = [
  { label: "New members", count: "new_members", list: "new_list", icon: UserPlus },
  { label: "Renewals", count: "renewed_members", list: "renewed_list", icon: Repeat },
  { label: "Expiring today", count: "expired_members", list: "expired_list", icon: CalendarClock },
] as const;
const time = new Intl.DateTimeFormat("en-IN", {
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});

export function MembershipActivity({
  query,
  onView,
}: {
  query: UseQueryResult<Awaited<ReturnType<typeof reportsApi.getDailyStats>>>;
  onView: (m: Member, opener: HTMLButtonElement | null) => void;
}) {
  const [selected, setSelected] = useState<(typeof categories)[number] | null>(null);
  const categoryOpener = useRef<HTMLButtonElement | null>(null);
  const openingMember = useRef(false);
  const stats = query.data;
  const events = stats
    ? [
        ...stats.new_list.map((member) => ({
          member,
          action: "Joined",
          timestamp: member.createdAt,
        })),
        ...stats.renewed_list.map((member) => ({
          member,
          action: "Renewed",
          timestamp: member.subscription.renewedAt,
        })),
      ]
        .filter((e) => e.timestamp && Number.isFinite(Date.parse(e.timestamp)))
        .sort((a, b) => Date.parse(b.timestamp!) - Date.parse(a.timestamp!))
        .slice(0, 5)
    : [];
  return (
    <section className="ov-panel" aria-labelledby="activity-title">
      <header className="ov-panel-head">
        <div>
          <h2 id="activity-title">Membership activity</h2>
          <p>Today’s changes</p>
        </div>
      </header>
      <QueryStatus query={query} label="Membership activity" />
      {stats && (
        <>
          <div className="ov-activity-counts">
            {categories.map((c) => (
              <button
                key={c.count}
                type="button"
                onClick={(e) => {
                  categoryOpener.current = e.currentTarget;
                  openingMember.current = false;
                  setSelected(c);
                }}
              >
                <span className="ov-category-icon">
                  <c.icon size={16} />
                  <ChevronRight size={13} />
                </span>
                <strong>{stats[c.count]}</strong>
                <span>{c.label}</span>
              </button>
            ))}
          </div>
          {events.length > 0 ? (
            <ul className="ov-list">
              {events.map(({ member, action, timestamp }) => (
                <li key={action + member.memberId}>
                  <button
                    className="ov-activity-row"
                    onClick={(e) => onView(member, e.currentTarget)}
                  >
                    <span>
                      <strong>{member.name}</strong>
                      <small>
                        {action} · {member.memberId}
                      </small>
                    </span>
                    <time dateTime={timestamp}>{time.format(new Date(timestamp!))}</time>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="ov-empty">No recent joins or renewals to display.</p>
          )}
        </>
      )}
      <Dialog
        open={!!selected}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        {selected && stats && (
          <DialogContent
            className="ov-dialog"
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              if (!openingMember.current) categoryOpener.current?.focus();
            }}
          >
            <DialogTitle>{selected.label}</DialogTitle>
            <DialogDescription>
              {stats[selected.count]} today · India Standard Time
            </DialogDescription>
            <div className="ov-dialog-list">
              {stats[selected.list].length ? (
                stats[selected.list].map((m) => (
                  <button
                    key={m.memberId}
                    className="ov-activity-row"
                    onClick={() => {
                      openingMember.current = true;
                      setSelected(null);
                      onView(m, categoryOpener.current);
                    }}
                  >
                    <span>
                      <strong>{m.name}</strong>
                      <small>
                        {m.memberId}
                        {m.mobile && ` · ${m.mobile}`}
                      </small>
                      <small>
                        {m.subscription.planLabel} · Ends {formatDate(m.subscription.endDate)}
                      </small>
                    </span>
                    <ChevronRight size={16} />
                  </button>
                ))
              ) : (
                <p className="ov-empty">No members in this category today.</p>
              )}
            </div>
            <button className="ov-outline" onClick={() => setSelected(null)}>
              Dismiss
            </button>
          </DialogContent>
        )}
      </Dialog>
    </section>
  );
}
