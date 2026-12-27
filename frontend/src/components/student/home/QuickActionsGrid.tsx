import { CalendarOff, CreditCard, History, Phone, QrCode, User } from "lucide-react";
import type { StudentView } from "../navigation";
import { StudentCard } from "../StudentPrimitives";

interface QuickActionsGridProps {
  supportPhone?: string;
  onNavigate: (view: StudentView) => void;
  onRenew: () => void;
}

export function QuickActionsGrid({ supportPhone, onNavigate, onRenew }: QuickActionsGridProps) {
  const cleanPhone = supportPhone?.trim();
  const telHref = cleanPhone ? `tel:${cleanPhone.replace(/[^\d+]/g, "")}` : null;

  const actions = [
    {
      id: "pass",
      label: "Show QR pass",
      sub: "Scan at counter",
      icon: QrCode,
      onClick: () => onNavigate("pass"),
      highlight: true,
    },
    {
      id: "history",
      label: "Meal history",
      sub: "Recent check-ins",
      icon: History,
      onClick: () => onNavigate("history"),
    },
    {
      id: "renew",
      label: "Renew plan",
      sub: "Plan & billing",
      icon: CreditCard,
      onClick: onRenew,
    },
    {
      id: "pause",
      label: "Pause meals",
      sub: "Vacation mode",
      icon: CalendarOff,
      onClick: () => onNavigate("meals"),
    },
    {
      id: "profile",
      label: "Profile",
      sub: "Account & theme",
      icon: User,
      onClick: () => onNavigate("profile"),
    },
  ];

  return (
    <StudentCard className="space-y-3">
      <h2 className="font-display text-base font-bold text-foreground">Quick actions</h2>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <button
              key={action.id}
              type="button"
              onClick={action.onClick}
              className={
                action.highlight ? "stu-quick-tile stu-quick-tile--primary" : "stu-quick-tile"
              }
            >
              <span className="stu-quick-icon" aria-hidden="true">
                <Icon className="h-4.5 w-4.5" />
              </span>
              <span className="min-w-0 text-left">
                <span className="block text-xs font-bold leading-snug sm:text-[13px]">
                  {action.label}
                </span>
                <span className="block text-[11px] leading-snug opacity-75">{action.sub}</span>
              </span>
            </button>
          );
        })}

        {telHref ? (
          <a href={telHref} className="stu-quick-tile">
            <span className="stu-quick-icon" aria-hidden="true">
              <Phone className="h-4.5 w-4.5" />
            </span>
            <span className="min-w-0 text-left">
              <span className="block text-xs font-bold leading-snug sm:text-[13px]">Support</span>
              <span className="block text-[11px] leading-snug opacity-75">{cleanPhone}</span>
            </span>
          </a>
        ) : (
          <button type="button" onClick={() => onNavigate("profile")} className="stu-quick-tile">
            <span className="stu-quick-icon" aria-hidden="true">
              <Phone className="h-4.5 w-4.5" />
            </span>
            <span className="min-w-0 text-left">
              <span className="block text-xs font-bold leading-snug sm:text-[13px]">Support</span>
              <span className="block text-[11px] leading-snug opacity-75">Mess office help</span>
            </span>
          </button>
        )}
      </div>
    </StudentCard>
  );
}
