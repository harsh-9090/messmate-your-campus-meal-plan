import { passwordChecks } from "@/components/auth/passwordChecks";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, type FormEvent } from "react";
import { authStyles } from "@/components/auth/authStyles";
import { AuthLayout } from "@/components/auth/AuthLayout";
import {
  AuthField,
  FormHeading,
  FormError,
  PasswordRequirements,
} from "@/components/auth/AuthFields";
import { LandingButton } from "@/components/landing/primitives";
import { ArrowUpRight } from "lucide-react";
import { authApi } from "@/lib/messmate/api";
interface ResetSearchParams {
  token?: string;
  memberId?: string;
}

export const Route = createFileRoute("/reset-password")({
  validateSearch: (search: Record<string, unknown>): ResetSearchParams => {
    return {
      token: search.token as string | undefined,
      memberId: search.memberId as string | undefined,
    };
  },
  head: () => ({
    links: authStyles,
    meta: [
      { title: "Reset Password - Mom's Kitchen" },
      {
        name: "description",
        content: "Enter your secure token and complete resetting your account password.",
      },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const { memberId, token } = Route.useSearch(),
    navigate = useNavigate();
  const [password, setPassword] = useState(""),
    [confirm, setConfirm] = useState(""),
    [busy, setBusy] = useState(false),
    [success, setSuccess] = useState(false),
    [error, setError] = useState("");
  const checks = passwordChecks(password),
    allPassed = checks.every(([, passed]) => passed);
  useEffect(() => {
    if (!success) return;
    const id = setTimeout(() => navigate({ to: "/login" }), 3000);
    return () => clearTimeout(id);
  }, [success, navigate]);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy || !memberId || !token) return;
    if (!allPassed) {
      setError("Password must meet all security requirements.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      await authApi.resetPassword(memberId, token, password);
      setSuccess(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to reset password. The link may have expired.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthLayout>
      {!memberId || !token ? (
        <>
          <FormHeading title="This link is incomplete.">
            Request a new reset link to change your password.
          </FormHeading>
          <LandingButton asChild>
            <Link to="/forgot-password">Request a reset link</Link>
          </LandingButton>
        </>
      ) : success ? (
        <FormHeading title="Password updated." focusOnMount>
          Your new password is ready. Taking you back to sign in…
        </FormHeading>
      ) : (
        <>
          <FormHeading title="Set a new password.">Choose a password for {memberId}.</FormHeading>
          <form className="auth-form" onSubmit={submit}>
            <AuthField
              id="password"
              label="New password"
              type="password"
              required
              autoComplete="new-password"
              aria-describedby="password-rules"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <AuthField
              id="confirmPassword"
              label="Confirm password"
              type="password"
              required
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
            <PasswordRequirements checks={checks} />
            <FormError message={error} />
            <LandingButton type="submit" disabled={busy || (password.length > 0 && !allPassed)}>
              {busy ? "Updating…" : "Reset password"}
              <ArrowUpRight aria-hidden="true" />
            </LandingButton>
          </form>
        </>
      )}
      <p className="auth-footer">
        <Link to="/login">Back to sign in</Link>
      </p>
    </AuthLayout>
  );
}
