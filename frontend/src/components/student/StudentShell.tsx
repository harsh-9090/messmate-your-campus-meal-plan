import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Bell, ChevronDown, LogOut, User, WifiOff } from "lucide-react";
import { ThemeToggle } from "@/components/messmate/ThemeToggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/lib/messmate/auth";
import type { DashboardNotification, Member } from "@/lib/messmate/types";
import { STUDENT_NAV_ITEMS, type StudentView } from "./navigation";
import { AlertsSheet } from "./AlertsSheet";
import "./student.css";

interface StudentShellProps {
  member: Member;
  activeView: StudentView;
  onSelectView: (view: StudentView) => void;
  isOnline: boolean;
  notifications: DashboardNotification[];
  formatHolidayDate: (n: DashboardNotification) => string;
  children: ReactNode;
}

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function isEditableElement(el: Element | null): boolean {
  if (!el) return false;
  const tag = el.tagName;
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  if (tag === "INPUT") {
    const type = (el as HTMLInputElement).type;
    return !["checkbox", "radio", "button", "submit", "reset", "file"].includes(type);
  }
  return (el as HTMLElement).isContentEditable;
}

export function StudentShell({
  member,
  activeView,
  onSelectView,
  isOnline,
  notifications,
  formatHolidayDate,
  children,
}: StudentShellProps) {
  const logout = useAuth((s) => s.logout);
  const navigate = useNavigate();

  const [alertsOpen, setAlertsOpen] = useState(false);
  const [seenIds, setSeenIds] = useState<number[]>([]);
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  const storageKey = `messmate:seen-notices:${member.memberId}`;

  // Hydrate seen notice IDs per member
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setSeenIds(parsed);
      }
    } catch {
      // Ignore malformed storage
    }
  }, [storageKey]);

  const hasUnread = useMemo(
    () => notifications.some((n) => !seenIds.includes(n.id)),
    [notifications, seenIds],
  );

  const handleOpenAlerts = (open: boolean) => {
    setAlertsOpen(open);
    if (open && notifications.length > 0) {
      const merged = Array.from(new Set([...seenIds, ...notifications.map((n) => n.id)]));
      setSeenIds(merged);
      try {
        localStorage.setItem(storageKey, JSON.stringify(merged));
      } catch {
        // Ignore storage quota issues
      }
    }
  };

  // Detect mobile virtual keyboard so the fixed bottom nav tucks away cleanly
  useEffect(() => {
    if (typeof window === "undefined") return;

    const updateKeyboardState = () => {
      const isNarrow = window.innerWidth < 1024;
      if (!isNarrow) {
        setKeyboardOpen(false);
        return;
      }
      const editableFocused = isEditableElement(document.activeElement);
      const vv = window.visualViewport;
      const viewportShrunk = vv ? window.innerHeight - vv.height > 140 : false;
      setKeyboardOpen(editableFocused && (viewportShrunk || window.innerHeight < 520));
    };

    const vv = window.visualViewport;
    vv?.addEventListener("resize", updateKeyboardState);
    window.addEventListener("focusin", updateKeyboardState);
    window.addEventListener("focusout", updateKeyboardState);
    window.addEventListener("resize", updateKeyboardState);

    return () => {
      vv?.removeEventListener("resize", updateKeyboardState);
      window.removeEventListener("focusin", updateKeyboardState);
      window.removeEventListener("focusout", updateKeyboardState);
      window.removeEventListener("resize", updateKeyboardState);
    };
  }, []);

  const currentNav =
    STUDENT_NAV_ITEMS.find((item) => item.id === activeView) ?? STUDENT_NAV_ITEMS[0];
  const initials = getInitials(member.name);

  const handleSignOut = async () => {
    await logout();
    await navigate({ to: "/login" });
  };

  return (
    <div className="mk-student" data-keyboard-open={keyboardOpen ? "true" : "false"}>
      <a className="stu-skip" href="#student-content">
        Skip to content
      </a>

      {/* Sticky Branded Header (compact on mobile, inline pill nav on desktop) */}
      <header className="stu-header">
        <div className="stu-header-inner">
          {/* Brand Crest & Wordmark */}
          <button
            type="button"
            className="stu-brand"
            onClick={() => onSelectView("home")}
            aria-label="Mom's Kitchen Home"
          >
            <img
              src="/apple-touch-icon.png"
              alt=""
              width={34}
              height={34}
              className="stu-brand-crest"
            />
            <span className="stu-brand-text">
              <span className="stu-brand-name">Mom&apos;s Kitchen</span>
              <span className="stu-brand-sub lg:hidden">{currentNav.label}</span>
              <span className="stu-brand-sub hidden lg:block">Student dining</span>
            </span>
          </button>

          {/* Desktop Inline Pill Navigation (>= 1024px) */}
          <nav className="stu-desktop-nav" aria-label="Student navigation">
            {STUDENT_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectView(item.id)}
                  aria-current={isActive ? "page" : undefined}
                  className={`stu-nav-pill ${item.isPrimary ? "stu-nav-pill--pass" : ""}`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Utility Controls */}
          <div className="stu-header-actions">
            <button
              type="button"
              className="stu-icon-btn"
              onClick={() => handleOpenAlerts(true)}
              aria-label={hasUnread ? "Kitchen notices (unread)" : "Kitchen notices"}
              title="Kitchen notices"
            >
              <Bell className="h-[19px] w-[19px]" aria-hidden="true" />
              {hasUnread && <span className="stu-alert-dot" aria-hidden="true" />}
            </button>

            <ThemeToggle transition="fade" />

            {/* Mobile: avatar button jumps directly to Profile (keeps header calm) */}
            <div className="lg:hidden">
              <button
                type="button"
                className="stu-avatar-btn"
                onClick={() => onSelectView("profile")}
                aria-label={`Open profile for ${member.name}`}
              >
                <span className="stu-avatar-circle">
                  {member.photoUrl ? (
                    <img src={member.photoUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    initials
                  )}
                </span>
              </button>
            </div>

            {/* Desktop: account dropdown menu */}
            <div className="hidden lg:block">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="stu-avatar-btn"
                    aria-label={`Account menu for ${member.name}`}
                  >
                    <span className="stu-avatar-circle">
                      {member.photoUrl ? (
                        <img src={member.photoUrl} alt="" className="h-full w-full object-cover" />
                      ) : (
                        initials
                      )}
                    </span>
                    <span className="stu-avatar-meta">
                      <span className="stu-avatar-name">{member.name}</span>
                      <span className="stu-avatar-id">{member.memberId}</span>
                    </span>
                    <ChevronDown
                      className="h-3.5 w-3.5 text-muted-foreground shrink-0"
                      aria-hidden="true"
                    />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56 rounded-2xl p-1.5">
                  <DropdownMenuLabel className="px-2.5 py-2">
                    <div className="font-display font-bold text-sm truncate">{member.name}</div>
                    <div className="text-xs font-normal text-muted-foreground truncate">
                      {member.memberId} · {member.subscription.planLabel}
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="rounded-xl cursor-pointer py-2.5"
                    onSelect={() => onSelectView("profile")}
                  >
                    <User className="h-4 w-4 mr-2" />
                    Profile &amp; Plan
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="rounded-xl cursor-pointer py-2.5 text-destructive focus:text-destructive"
                    onSelect={handleSignOut}
                  >
                    <LogOut className="h-4 w-4 mr-2" />
                    Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>
      </header>

      {/* Slim Offline Status Bar (only shown when offline) */}
      {!isOnline && (
        <div className="stu-offline-bar" role="status">
          <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Offline — showing your saved QR pass and cached info.</span>
        </div>
      )}

      {/* Main Content Container */}
      <main id="student-content" className="stu-main" tabIndex={-1}>
        <div key={activeView} className="stu-view-enter">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Navigation Bar (< 1024px) */}
      <nav className="stu-bottom-nav" aria-label="Mobile student navigation">
        <div className="stu-bottom-list">
          {STUDENT_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                aria-current={isActive ? "page" : undefined}
                aria-label={item.label}
                className={`stu-bottom-item ${item.isPrimary ? "stu-bottom-pass" : ""}`}
              >
                <span className="stu-bottom-icon">
                  <Icon
                    className={item.isPrimary ? "h-5 w-5" : "h-[19px] w-[19px]"}
                    aria-hidden="true"
                  />
                </span>
                <span>{item.mobileLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Kitchen Notices Drawer/Sheet */}
      <AlertsSheet
        open={alertsOpen}
        onOpenChange={handleOpenAlerts}
        notifications={notifications}
        formatHolidayDate={formatHolidayDate}
      />
    </div>
  );
}
