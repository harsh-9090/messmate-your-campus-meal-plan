import { Link, createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { authStyles } from "@/components/auth/authStyles";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { AuthField, FormHeading, FormError } from "@/components/auth/AuthFields";
import { LandingButton } from "@/components/landing/primitives";
import { ArrowUpRight } from "lucide-react";
import { authApi } from "@/lib/messmate/api";
export const Route = createFileRoute("/forgot-password")({
  head: () => ({
    links: authStyles,
    meta: [
      { title: "Forgot Password - Mom's Kitchen" },
      {
        name: "description",
        content: "Reset your Mom's Kitchen password securely via your registered email.",
      },
    ],
  }),
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const [memberId, setMemberId] = useState(""),
    [busy, setBusy] = useState(false),
    [success, setSuccess] = useState(false),
    [error, setError] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!memberId.trim()) {
      setError("Enter your Member ID or email.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      await authApi.forgotPassword(memberId.trim());
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <AuthLayout>
      {success ? (
        <FormHeading title="Check your inbox." focusOnMount>
          Open the reset link sent to your registered email address. If you don’t see it, check your
          spam folder.
        </FormHeading>
      ) : (
        <>
          <FormHeading title="Forgot your password?">
            Enter your Member ID or email to request a reset link.
          </FormHeading>
          <form className="auth-form" onSubmit={submit}>
            <AuthField
              id="memberId"
              label="Member ID or email"
              autoComplete="username"
              placeholder="e.g. MK001 or name@gmail.com"
              value={memberId}
              onChange={(e) => setMemberId(e.target.value)}
            />
            <FormError message={error} />
            <LandingButton type="submit" disabled={busy}>
              {busy ? "Sending…" : "Send reset link"}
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
