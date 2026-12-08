import { useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { useAuth } from "@/lib/messmate/auth";
import { authApi } from "@/lib/messmate/api";
import { LandingButton } from "@/components/landing/primitives";
import { authStyles } from "./authStyles";
import { AuthLayout } from "./AuthLayout";
import { AuthField, FormHeading, FormError } from "./AuthFields";

export function EmailVerificationPanel({
  member,
  onVerified,
}: {
  member: { email: string };
  onVerified: () => void;
}) {
  const [otp, setOtp] = useState(""),
    [busy, setBusy] = useState(false),
    [resending, setResending] = useState(false),
    [error, setError] = useState(""),
    [status, setStatus] = useState("");
  const logout = useAuth((s) => s.logout),
    navigate = useNavigate();
  async function verify(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setStatus("");
    if (otp.length !== 6) {
      setError("Enter the six-digit verification code.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await authApi.verifyEmail(otp);
      toast.success("Email verified successfully!", { richColors: false });
      onVerified();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid or expired verification code.");
    } finally {
      setBusy(false);
    }
  }
  async function resend() {
    setResending(true);
    setError("");
    setStatus("");
    try {
      await authApi.resendVerification();
      setStatus("A new code was sent to your email.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not resend your code.");
    } finally {
      setResending(false);
    }
  }
  return (
    <>
      <link rel="stylesheet" href={authStyles[0].href} precedence="auth" />
      <AuthLayout>
        <FormHeading title="Verify your email.">
          Enter the six-digit code sent to {member.email}.
        </FormHeading>
        <form className="auth-form" onSubmit={verify}>
          <AuthField
            id="otp"
            label="Verification code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            disabled={busy}
            value={otp}
            aria-describedby="otp-help"
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
          />
          <p className="auth-note" id="otp-help">
            Your code is valid for five minutes.
          </p>
          <FormError message={error} />
          <LandingButton type="submit" disabled={busy}>
            {busy ? "Verifying…" : "Verify code"}
          </LandingButton>
        </form>
        <div className="auth-footer">
          <button type="button" className="auth-text" disabled={resending || busy} onClick={resend}>
            {resending ? "Sending…" : "Resend code"}
          </button>
          <span aria-hidden="true"> · </span>
          <button
            type="button"
            className="auth-text"
            onClick={async () => {
              await logout();
              await navigate({ to: "/login" });
            }}
          >
            Sign out
          </button>
        </div>
        <p role="status" className="auth-note">
          {status}
        </p>
      </AuthLayout>
    </>
  );
}
