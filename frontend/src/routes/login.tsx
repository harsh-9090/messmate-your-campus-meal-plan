import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, type FormEvent } from "react";
import { authStyles } from "@/components/auth/authStyles";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { AuthField, FormHeading, FormError } from "@/components/auth/AuthFields";
import { LandingButton } from "@/components/landing/primitives";
import { ArrowUpRight } from "lucide-react";
import { useAuth } from "@/lib/messmate/auth";
import { ApiError } from "@/lib/messmate/api";
import { toast } from "sonner";
export const Route = createFileRoute("/login")({
  head: () => ({
    links: authStyles,
    meta: [
      { title: "Sign in - Mom's Kitchen" },
      {
        name: "description",
        content: "Mom's Kitchen mess management - log in as admin, staff, or member.",
      },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const login = useAuth((s) => s.login),
    navigate = useNavigate();
  const [memberId, setMemberId] = useState(""),
    [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    const saved = localStorage.getItem("remembered_email");
    if (saved) setMemberId((value) => value || saved);
  }, []);
  async function signIn(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (remember) localStorage.setItem("remembered_email", memberId.trim());
    else localStorage.removeItem("remembered_email");
    if (!memberId.trim() || !password) {
      setError("Enter your Member ID or email and your password.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const user = await login(memberId.trim(), password, remember);
      toast.success(`Welcome, ${user.name}`, { richColors: false });
      await navigate({
        to: user.role === "admin" ? "/admin" : user.role === "staff" ? "/staff/scanner" : "/member",
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Sign-in failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthLayout>
      <FormHeading title="Hey, welcome back!">Let’s get your meals sorted.</FormHeading>
      <form className="auth-form" onSubmit={signIn} aria-busy={busy}>
        <AuthField
          id="mid"
          name="username"
          label="Member ID or email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="e.g. MK001 or name@gmail.com"
          value={memberId}
          onChange={(e) => setMemberId(e.target.value)}
        />
        <AuthField
          id="pw"
          name="password"
          label="Password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          action={<Link to="/forgot-password">Forgot password?</Link>}
        />
        <label className="auth-check">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
          />
          Keep me logged in
        </label>
        <FormError message={error} />
        <LandingButton type="submit" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
          <ArrowUpRight aria-hidden="true" />
        </LandingButton>
      </form>
      <p className="auth-footer">
        New student? <Link to="/register">Join Mom’s Kitchen</Link>
      </p>
    </AuthLayout>
  );
}
