import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ChevronDown,
  ChevronRight,
  LogOut,
  Megaphone,
  Menu,
  ScanLine,
  Settings,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AdminSidebar } from "@/components/messmate/AdminSidebar";
import { ThemeToggle } from "@/components/messmate/ThemeToggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { TooltipProvider } from "@/components/ui/tooltip";
import { renewalsApi } from "@/lib/messmate/api";
import { useAuth } from "@/lib/messmate/auth";
import { destinations } from "./navigation";
import "./admin.css";

const desktopQuery = "(min-width: 64rem)";
const shortcuts = ["/admin", "/admin/members", "/staff/scanner", "/admin/renewals"];

function AccountMenu() {
  const user = useAuth((s) => s.user);
  const logout = useAuth((s) => s.logout);
  const navigate = useNavigate();
  const initials = user?.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("");
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className="adm-account">
          <span className="adm-avatar">{initials}</span>
          <span className="adm-account-name">{user?.name}</span>
          <span className="sr-only">Account menu</span>
          <ChevronDown aria-hidden="true" size={14} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="adm-account-menu">
        <DropdownMenuLabel>
          {user?.name}
          <small>{user?.id}</small>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/admin/settings">
            <Settings /> Settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={async () => {
            await logout();
            await navigate({ to: "/login" });
          }}
        >
          <LogOut /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AdminShell({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname.replace(/\/$/, "") });
  const current = destinations.find((item) => item.to === path);
  const [desktop, setDesktop] = useState(
    () => typeof window !== "undefined" && window.matchMedia(desktopQuery).matches,
  );
  const [collapsed, setCollapsed] = useState(
    () => typeof window !== "undefined" && localStorage.getItem("mk-admin-rail") === "collapsed",
  );
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement | null>(null);
  const { data } = useQuery({
    queryKey: ["admin-pending-renewals-count"],
    queryFn: () => renewalsApi.getPendingCount(),
    refetchInterval: 300_000,
    refetchIntervalInBackground: false,
  });
  useEffect(() => {
    const media = window.matchMedia(desktopQuery);
    const resize = () => {
      setDesktop(media.matches);
      if (media.matches) setOpen(false);
    };
    resize();
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, []);
  function openDrawer(trigger: HTMLButtonElement) {
    opener.current = trigger;
    setOpen(true);
  }
  function toggleRail() {
    if (!desktop) {
      openDrawer(document.activeElement as HTMLButtonElement);
      return;
    }
    localStorage.setItem("mk-admin-rail", collapsed ? "expanded" : "collapsed");
    setCollapsed(!collapsed);
  }
  const Content = path === "/staff/scanner" ? "div" : "main";
  const title = current?.title ?? current?.label;
  return (
    <TooltipProvider delayDuration={180}>
      <div className="mk-admin" data-compact={!desktop || collapsed}>
        <a className="adm-skip" href="#admin-content">
          Skip to content
        </a>
        <aside className="adm-sidebar">
          <AdminSidebar
            path={path}
            compact={!desktop || collapsed}
            pending={data?.count}
            onToggle={toggleRail}
          />
        </aside>
        <div className="adm-workspace">
          <header className="adm-toolbar">
            <div className="adm-toolbar-inner">
              <button
                className="adm-mobile-menu adm-icon"
                type="button"
                aria-label="Open admin navigation"
                aria-expanded={open}
                aria-haspopup="dialog"
                onClick={(e) => openDrawer(e.currentTarget)}
              >
                <Menu size={20} />
              </button>
              <nav className="adm-crumb" aria-label="Breadcrumb">
                <Link
                  to="/admin"
                  activeOptions={{ exact: true }}
                  aria-label="Mom’s Kitchen workspace"
                >
                  <img
                    className="adm-mobile-crest"
                    src="/apple-touch-icon.png"
                    width="30"
                    height="30"
                    alt=""
                  />
                  <span>Workspace</span>
                </Link>
                <ChevronRight aria-hidden="true" size={14} />
                <span aria-current="page">{title}</span>
              </nav>
              <div className="adm-tools">
                <Link to="/staff/scanner" className="adm-scan">
                  <ScanLine size={17} /> Scan QR
                </Link>
                <Link
                  className="adm-icon"
                  to="/admin/notifications"
                  aria-label="Announcements"
                  title="Announcements"
                >
                  <Megaphone size={19} />
                </Link>
                <ThemeToggle transition="fade" />
                <AccountMenu />
              </div>
            </div>
          </header>
          <Content id="admin-content" className="adm-content" tabIndex={-1}>
            {children}
          </Content>
        </div>
        <nav className="adm-bottom" aria-label="Mobile shortcuts">
          {shortcuts.map((to) => {
            const item = destinations.find((i) => i.to === to)!;
            const label =
              to === "/admin" ? "Home" : to === "/staff/scanner" ? "Scan QR" : item.label;
            return (
              <Link
                key={to}
                to={to}
                activeOptions={{ exact: true }}
                aria-current={path === to ? "page" : undefined}
              >
                <span>
                  <item.icon size={19} />
                  {to === "/admin/renewals" && !!data?.count && (
                    <b aria-label={`${data.count} pending`}>{data.count}</b>
                  )}
                </span>
                {label}
              </Link>
            );
          })}
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={open}
            data-current={!shortcuts.includes(path)}
            onClick={(e) => openDrawer(e.currentTarget)}
          >
            <Menu size={19} />
            More
          </button>
        </nav>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent
            side="left"
            className="adm-drawer"
            aria-describedby={undefined}
            onCloseAutoFocus={(e) => {
              e.preventDefault();
              if (opener.current?.getClientRects().length) opener.current.focus();
              else document.getElementById("admin-content")?.focus();
            }}
          >
            <SheetTitle className="sr-only">Admin navigation</SheetTitle>
            <AdminSidebar path={path} pending={data?.count} onNavigate={() => setOpen(false)} />
          </SheetContent>
        </Sheet>
      </div>
    </TooltipProvider>
  );
}
