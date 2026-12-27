import { useState } from "react";
import { Bell, CalendarX2, Megaphone } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { DashboardNotification } from "@/lib/messmate/types";
import { StudentEmptyState, StudentStatusPill } from "./StudentPrimitives";

export function AlertsSheet({
  open,
  onOpenChange,
  notifications,
  formatHolidayDate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  notifications: DashboardNotification[];
  formatHolidayDate: (n: DashboardNotification) => string;
}) {
  const [filter, setFilter] = useState<"all" | "holiday" | "general">("all");

  const hasHolidays = notifications.some((n) => n.type === "holiday");
  const hasGeneral = notifications.some((n) => n.type !== "holiday");

  const filtered =
    filter === "all"
      ? notifications
      : filter === "holiday"
        ? notifications.filter((n) => n.type === "holiday")
        : notifications.filter((n) => n.type !== "holiday");

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex w-[min(26rem,100vw)] flex-col border-l border-border bg-background p-0"
      >
        <SheetHeader className="border-b border-border px-5 py-4 text-left space-y-2">
          <div>
            <SheetTitle className="flex items-center gap-2 font-display text-lg font-bold text-foreground">
              <Bell className="h-4.5 w-4.5" aria-hidden="true" />
              Kitchen notices
            </SheetTitle>
            <SheetDescription className="text-xs text-muted-foreground">
              Announcements and scheduled meal closures from Mom&apos;s Kitchen.
            </SheetDescription>
          </div>

          {hasHolidays && hasGeneral && (
            <div
              role="tablist"
              aria-label="Filter kitchen notices"
              className="inline-flex w-fit self-start rounded-full border border-border bg-secondary/60 p-1"
            >
              {(
                [
                  { id: "all" as const, label: `All (${notifications.length})` },
                  { id: "holiday" as const, label: "Closures" },
                  { id: "general" as const, label: "Notices" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === tab.id}
                  onClick={() => setFilter(tab.id)}
                  className={cn(
                    "min-h-[40px] cursor-pointer rounded-full px-3.5 text-xs font-semibold transition-colors",
                    filter === tab.id
                      ? "bg-[#123D29] text-white dark:bg-[#E4F2DF] dark:text-[#123D29]"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </SheetHeader>

        <div className="flex-1 space-y-3 overflow-y-auto p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          {filtered.length === 0 ? (
            <StudentEmptyState
              icon={Bell}
              title="All caught up"
              description="No active announcements or holiday notices in this view."
            />
          ) : (
            filtered.map((n) => {
              const isHoliday = n.type === "holiday";
              return (
                <article key={n.id} className="stu-card space-y-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <StudentStatusPill
                      tone={isHoliday ? "denied" : "active"}
                      label={isHoliday && n.holidayDate ? formatHolidayDate(n) : "Kitchen notice"}
                      showIcon={false}
                      className="whitespace-normal text-left"
                    />
                    <span className="shrink-0 text-muted-foreground" aria-hidden="true">
                      {isHoliday ? (
                        <CalendarX2 className="h-4 w-4 text-destructive" />
                      ) : (
                        <Megaphone className="h-4 w-4" />
                      )}
                    </span>
                  </div>
                  <h3 className="font-display text-sm font-bold leading-snug text-foreground">
                    {n.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-muted-foreground">{n.content}</p>
                </article>
              );
            })
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
