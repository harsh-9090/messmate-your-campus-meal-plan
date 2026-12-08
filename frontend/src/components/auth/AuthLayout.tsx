import { Link } from "@tanstack/react-router";
import { ArrowLeft, Moon, Sun } from "lucide-react";
import type { ReactNode } from "react";

export function AuthLayout({
  joining = false,
  children,
}: {
  joining?: boolean;
  children: ReactNode;
}) {
  const toggleTheme = () => {
    const dark = document.documentElement.classList.toggle("dark");
    localStorage.setItem("theme", dark ? "dark" : "light");
  };

  return (
    <div className="mk-auth">
      <header className="auth-header">
        <Link className="auth-wordmark" to="/">
          <img src="/apple-touch-icon.png" alt="" width="36" height="36" />
          Mom’s Kitchen
        </Link>
        <nav aria-label="Page controls">
          <Link to="/" className="auth-home" aria-label="Home">
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Home</span>
          </Link>
          <button type="button" className="auth-theme" onClick={toggleTheme}>
            <span className="auth-to-dark">
              <Moon size={19} />
              <span className="sr-only">Switch to dark mode</span>
            </span>
            <span className="auth-to-light">
              <Sun size={19} />
              <span className="sr-only">Switch to light mode</span>
            </span>
          </button>
        </nav>
      </header>
      <main className="auth-spread">
        <aside className="auth-story" aria-label="Mom’s Kitchen">
          <div className="auth-story-copy">
            <p className="auth-story-title">
              {joining ? "New here?" : "Good food."}
              <em>{joining ? "Welcome to the fam." : "Good to have you back."}</em>
            </p>
            <p>
              {joining
                ? "Your digital meal pass, meal history and renewals, all in one place."
                : "Your favourite meals are waiting for you."}
            </p>
          </div>
          <div className="auth-photo">
            <picture>
              <source
                media="(min-width: 60rem), (min-width: 40rem) and (min-height: 44rem)"
                srcSet={
                  joining ? "/images/moms_fresh_cooking.webp" : "/images/moms_special_thali.webp"
                }
              />
              <img
                src="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs="
                width="1024"
                height="1024"
                alt={
                  joining
                    ? "Fresh vegetables being prepared at the kitchen counter."
                    : "A thali with roti, rice and bowls of vegetables."
                }
              />
            </picture>
          </div>
        </aside>
        <div className="auth-form-area">
          <div className="auth-form-inner">{children}</div>
        </div>
      </main>
    </div>
  );
}
