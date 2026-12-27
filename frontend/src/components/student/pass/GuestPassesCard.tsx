import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { AlertCircle, ChevronDown, ExternalLink, Loader2, Share2, Ticket } from "lucide-react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDate, formatINR } from "@/lib/messmate/dateHelpers";
import type { GuestPass, Meal, MealWindow } from "@/lib/messmate/types";
import { StudentCard, StudentEmptyState, StudentStatusPill } from "../StudentPrimitives";

interface GuestPassesCardProps {
  passes: GuestPass[] | undefined;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  windows: MealWindow[];
  todayStr: string;
  onCreatePass: (
    payload: { guestName?: string; date: string; meal: Meal },
    onSuccess: () => void,
  ) => void;
  isCreating: boolean;
}

const STATUS_META: Record<
  GuestPass["status"],
  { tone: "active" | "pending" | "neutral" | "expired"; label: string }
> = {
  active: { tone: "active", label: "Active" },
  pending_approval: { tone: "pending", label: "Pending payment" },
  used: { tone: "neutral", label: "Used" },
  expired: { tone: "expired", label: "Expired" },
};

export function GuestPassesCard({
  passes,
  isLoading,
  isError,
  onRetry,
  windows,
  todayStr,
  onCreatePass,
  isCreating,
}: GuestPassesCardProps) {
  const [showForm, setShowForm] = useState(false);
  const [showPast, setShowPast] = useState(false);
  const [guestName, setGuestName] = useState("");
  const [guestDate, setGuestDate] = useState(todayStr);
  const [guestMeal, setGuestMeal] = useState<Meal>("Lunch");

  const getGuestPriceOf = (mealType: Meal) => {
    const w = windows.find((x) => x.meal === mealType);
    return w?.guestPrice !== undefined ? w.guestPrice : mealType === "Breakfast" ? 80 : 120;
  };

  const allPasses = passes ?? [];
  const activePasses = allPasses.filter(
    (gp) => gp.status === "active" || gp.status === "pending_approval",
  );
  const pastPasses = allPasses.filter((gp) => gp.status === "used" || gp.status === "expired");

  const renderTicket = (gp: GuestPass) => {
    const meta = STATUS_META[gp.status] ?? { tone: "neutral" as const, label: gp.status };
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const shareText = encodeURIComponent(
      `Here is your Mom's Kitchen Guest Pass for ${gp.meal} on ${formatDate(gp.date)}. Present this link to scan: ${origin}/guest-pass/${gp.qr_token}`,
    );
    const whatsappLink = `https://api.whatsapp.com/send?text=${shareText}`;

    return (
      <div
        key={gp.id}
        className="rounded-2xl border border-border bg-background/60 p-3.5 space-y-2.5"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate font-display text-sm font-bold text-foreground">
              {gp.guest_name}
            </div>
            <div className="text-xs text-muted-foreground">
              {formatDate(gp.date)} · {gp.meal}
            </div>
          </div>
          <StudentStatusPill tone={meta.tone} label={meta.label} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5">
          <span className="font-display text-xs font-bold text-foreground">
            {formatINR(gp.price)}
          </span>
          <div className="flex items-center gap-2">
            <Link
              to="/guest-pass/$token"
              params={{ token: gp.qr_token }}
              className="stu-btn stu-btn-ghost min-h-[38px] px-3 text-xs"
            >
              <span>View pass</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </Link>
            {gp.status === "active" && (
              <a
                href={whatsappLink}
                target="_blank"
                rel="noopener noreferrer"
                className="stu-btn stu-btn-secondary min-h-[38px] px-3 text-xs"
              >
                <Share2 className="h-3 w-3" aria-hidden="true" />
                <span>Share</span>
              </a>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <StudentCard className="space-y-4 p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
        <div>
          <h2 className="font-display text-lg font-bold text-foreground">Guest passes</h2>
          <p className="text-xs text-muted-foreground">Invite a friend for a meal.</p>
        </div>
        <button
          type="button"
          className={cn(
            "stu-btn min-h-[42px] px-4 text-xs",
            showForm ? "stu-btn-secondary" : "stu-btn-primary",
          )}
          onClick={() => setShowForm(!showForm)}
        >
          {showForm ? "Cancel" : "+ Request pass"}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!guestDate) return;
            onCreatePass(
              {
                guestName: guestName.trim() || "Guest",
                date: guestDate,
                meal: guestMeal,
              },
              () => {
                setGuestName("");
                setShowForm(false);
              },
            );
          }}
          className="space-y-3 rounded-2xl border border-border bg-secondary/40 p-4"
        >
          <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            New guest ticket
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="gp-name" className="text-xs font-semibold">
              Guest name
            </Label>
            <Input
              id="gp-name"
              placeholder="Enter guest name…"
              className="min-h-[44px] rounded-xl bg-card"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="gp-date" className="text-xs font-semibold">
                Date
              </Label>
              <Input
                id="gp-date"
                type="date"
                min={todayStr}
                value={guestDate}
                onChange={(e) => setGuestDate(e.target.value)}
                className="min-h-[44px] rounded-xl bg-card"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="gp-meal" className="text-xs font-semibold">
                Meal
              </Label>
              <div className="relative">
                <select
                  id="gp-meal"
                  className="stu-input appearance-none pr-9 text-sm font-medium"
                  value={guestMeal}
                  onChange={(e) => setGuestMeal(e.target.value as Meal)}
                >
                  <option value="Breakfast">Breakfast (₹{getGuestPriceOf("Breakfast")})</option>
                  <option value="Lunch">Lunch (₹{getGuestPriceOf("Lunch")})</option>
                  <option value="Dinner">Dinner (₹{getGuestPriceOf("Dinner")})</option>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
              </div>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Pay {formatINR(getGuestPriceOf(guestMeal))} at the mess counter to activate this pass.
          </p>
          <button type="submit" className="stu-btn stu-btn-primary w-full" disabled={isCreating}>
            {isCreating && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            <span>Submit request ({formatINR(getGuestPriceOf(guestMeal))})</span>
          </button>
        </form>
      )}

      {isLoading ? (
        <div className="space-y-2.5" aria-hidden="true">
          <div className="stu-skeleton h-20 w-full" />
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center gap-2 py-6 text-center text-xs text-destructive">
          <AlertCircle className="h-5 w-5" aria-hidden="true" />
          <span>Couldn&apos;t load your guest passes.</span>
          <button
            type="button"
            onClick={onRetry}
            className="stu-btn stu-btn-secondary min-h-[38px] px-4 text-xs"
          >
            Retry
          </button>
        </div>
      ) : allPasses.length === 0 ? (
        <StudentEmptyState
          icon={Ticket}
          title="No guest passes yet"
          description="Request a ticket above whenever friends join you for a meal."
          className="py-6"
        />
      ) : (
        <div className="space-y-3">
          {activePasses.length > 0 && (
            <div className="space-y-2.5">{activePasses.map(renderTicket)}</div>
          )}

          {pastPasses.length > 0 && (
            <div className="border-t border-border pt-3 space-y-2.5">
              <button
                type="button"
                onClick={() => setShowPast(!showPast)}
                className="flex min-h-[40px] w-full cursor-pointer items-center justify-between border-0 bg-transparent text-xs font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground"
              >
                <span>Past passes ({pastPasses.length})</span>
                <ChevronDown
                  className={cn("h-4 w-4 transition-transform", showPast && "rotate-180")}
                  aria-hidden="true"
                />
              </button>
              {showPast && <div className="space-y-2.5">{pastPasses.map(renderTicket)}</div>}
            </div>
          )}
        </div>
      )}
    </StudentCard>
  );
}
