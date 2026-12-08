import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { ThemeToggle } from "@/components/messmate/ThemeToggle";
import { LandingButton, SectionContainer } from "./primitives";

const sections = [
  ["About us", "#about"],
  ["Meal timings", "#menu"],
  ["How to join", "#how-it-works"],
] as const;

function AccountLinks({ compact }: { compact: boolean }) {
  return (
    <div className="mk-nav-account" data-compact={compact}>
      <Link to="/login">
        <span className="mk-student-label">Student </span>login
      </Link>
      <LandingButton asChild className="mk-bar-register">
        <Link to="/register">
          Register <ArrowUpRight aria-hidden="true" />
        </Link>
      </LandingButton>
    </div>
  );
}

export function LandingHeader() {
  const [open, setOpen] = useState(false);
  const nav = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia("(min-width: 64rem)");
    const close = () => setOpen(false);
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !nav.current?.contains(event.target)) close();
    };
    desktop.addEventListener("change", close);
    document.addEventListener("pointerdown", outside);
    return () => {
      desktop.removeEventListener("change", close);
      document.removeEventListener("pointerdown", outside);
    };
  }, [open]);

  return (
    <header className="mk-header">
      <a className="mk-skip" href="#landing-main">
        Skip to content
      </a>
      <nav
        aria-label="Main navigation"
        ref={nav}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape" && open) {
            setOpen(false);
            trigger.current?.focus();
          }
        }}
      >
        <SectionContainer className="mk-nav-bar">
          <a className="mk-wordmark" href="#landing-top" onClick={() => setOpen(false)}>
            <img src="/apple-touch-icon.png" width="42" height="42" alt="" />
            Mom’s Kitchen
          </a>
          <AccountLinks compact />
          <button
            ref={trigger}
            className="mk-nav-trigger"
            type="button"
            aria-label={open ? "Close navigation" : "Open navigation"}
            aria-expanded={open}
            aria-controls="landing-navigation"
            onClick={() => setOpen(!open)}
          >
            {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </button>
          <div className="mk-nav-panel" id="landing-navigation" data-open={open}>
            {sections.map(([label, href]) => (
              <a key={href} href={href} onClick={() => setOpen(false)}>
                {label}
              </a>
            ))}
            <ThemeToggle />
            <LandingButton asChild className="mk-menu-register">
              <Link to="/register">
                Register <ArrowUpRight aria-hidden="true" />
              </Link>
            </LandingButton>
          </div>
          <AccountLinks compact={false} />
        </SectionContainer>
      </nav>
    </header>
  );
}
