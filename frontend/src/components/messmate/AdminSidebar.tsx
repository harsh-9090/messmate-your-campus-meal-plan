import { useEffect, useRef } from "react";
import { Link } from "@tanstack/react-router";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { navigation } from "@/components/admin/navigation";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface SidebarProps {
  path: string;
  compact?: boolean;
  pending?: number;
  onNavigate?: () => void;
  onToggle?: () => void;
}

export function AdminSidebar({
  path,
  compact = false,
  pending,
  onNavigate,
  onToggle,
}: SidebarProps) {
  const list = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = list.current;
    const item = nav?.querySelector('[aria-current="page"]');
    if (!nav || !item) return;
    const viewport = nav.getBoundingClientRect();
    const active = item.getBoundingClientRect();
    if (active.bottom > viewport.bottom) nav.scrollTop += active.bottom - viewport.bottom + 8;
    else if (active.top < viewport.top) nav.scrollTop += active.top - viewport.top - 8;
  }, [path, compact]);
  return (
    <div className="adm-navigation" data-compact={compact}>
      <Link
        to="/admin"
        activeOptions={{ exact: true }}
        className="adm-brand"
        aria-label={compact ? "Mom’s Kitchen dashboard" : undefined}
        onClick={onNavigate}
      >
        <img src="/apple-touch-icon.png" alt="" width="38" height="38" />
        {!compact && (
          <span>
            Mom’s Kitchen<small>Admin console</small>
          </span>
        )}
      </Link>
      <nav ref={list} className="adm-nav-list" aria-label="Admin navigation">
        {navigation.map(({ group, items }) => (
          <div className="adm-nav-group" key={group} role="group" aria-label={group}>
            {!compact && (
              <div className="adm-group-name" aria-hidden="true">
                {group}
              </div>
            )}
            {items.map(({ to, label, icon: Icon }) => {
              const count = to === "/admin/renewals" && pending ? pending : undefined;
              const name = count ? `${label}, ${count} pending` : label;
              const link = (
                <Link
                  to={to}
                  key={to}
                  aria-label={name}
                  aria-current={path === to ? "page" : undefined}
                  activeOptions={{ exact: true }}
                  className="adm-nav-item"
                  onClick={onNavigate}
                >
                  <Icon aria-hidden="true" size={17} strokeWidth={1.7} />
                  {!compact && <span>{label}</span>}
                  {count && (
                    <span aria-hidden="true" className="adm-nav-count">
                      {compact ? "" : count}
                    </span>
                  )}
                </Link>
              );
              return compact ? (
                <Tooltip key={to}>
                  <TooltipTrigger asChild>{link}</TooltipTrigger>
                  <TooltipContent side="right" sideOffset={10}>
                    {name}
                  </TooltipContent>
                </Tooltip>
              ) : (
                link
              );
            })}
          </div>
        ))}
      </nav>
      {onToggle && (
        <button
          type="button"
          className="adm-rail-toggle"
          onClick={onToggle}
          aria-label={compact ? "Expand navigation" : "Collapse navigation"}
          title={compact ? "Expand navigation" : "Collapse navigation"}
        >
          {compact ? (
            <PanelLeftOpen size={18} />
          ) : (
            <>
              <PanelLeftClose size={18} /> Collapse navigation
            </>
          )}
        </button>
      )}
    </div>
  );
}
