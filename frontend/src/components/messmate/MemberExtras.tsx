import React, { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/messmate/auth";
import { authApi } from "@/lib/messmate/api";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { ArrowRight, Loader2, LogOut, Mail, Star } from "lucide-react";
import { toast } from "sonner";

export function EmailVerificationPanel({ member, onVerified }: { member: any; onVerified: () => void }) {
  const [otp, setOtp] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const logout = useAuth((s) => s.logout);
  const navigate = useNavigate();

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.length !== 6) {
      toast.error("Please enter a valid 6-digit verification code.");
      return;
    }

    setSubmitting(true);
    try {
      await authApi.verifyEmail(otp);
      toast.success("Email verified successfully! Welcome to Mom's Kitchen.");
      onVerified();
    } catch (err: any) {
      toast.error(err?.message || "Invalid or expired verification code.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    setResending(true);
    try {
      await authApi.resendVerification();
      toast.success("Verification code resent to your email!");
    } catch (err: any) {
      toast.error(err?.message || "Failed to resend verification code.");
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-card border rounded-3xl p-6 sm:p-8 shadow-xl relative overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-primary" />

        <div className="flex flex-col items-center text-center">
          <div className="h-16 w-16 bg-primary/10 rounded-full flex items-center justify-center mb-6 text-primary animate-pulse">
            <Mail className="h-8 w-8" />
          </div>

          <h2 className="text-2xl font-bold tracking-tight text-foreground mb-2">
            Verify Your Email
          </h2>

          <p className="text-sm text-muted-foreground mb-6 max-w-sm">
            We have sent a 6-digit verification code to <span className="font-semibold text-foreground">{member.email}</span>. Please enter it below to activate your meal plan.
          </p>

          <form onSubmit={handleVerify} className="w-full space-y-5">
            <div className="space-y-2 text-left">
              <label className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                Verification Code
              </label>
              <input
                type="text"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                placeholder="Enter 6-digit code"
                className="w-full text-center tracking-[0.5em] text-2xl font-bold rounded-xl border border-input bg-background px-3 py-4 shadow-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-primary placeholder:tracking-normal placeholder:text-sm placeholder:font-normal"
                disabled={submitting}
              />
              <div className="text-[11px] text-muted-foreground text-center">
                OTP is valid for <span className="font-semibold text-foreground">5 minutes</span>.
              </div>
            </div>

            <Button type="submit" className="w-full h-12 rounded-xl text-base font-semibold" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Verifying...
                </>
              ) : (
                <>
                  Verify Code <ArrowRight className="ml-2 h-4 w-4" />
                </>
              )}
            </Button>
          </form>

          <div className="mt-6 flex flex-col sm:flex-row items-center justify-between w-full gap-4 pt-4 border-t text-sm">
            <button
              onClick={handleResend}
              disabled={resending || submitting}
              className="text-primary hover:underline font-medium focus:outline-none disabled:opacity-50"
            >
              {resending ? "Sending code..." : "Resend code"}
            </button>

            <button
              onClick={async () => {
                await logout();
                navigate({ to: "/login" });
              }}
              className="text-destructive hover:underline font-medium flex items-center gap-1 focus:outline-none"
            >
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function WrappedStatsDialog({ wrappedData }: { wrappedData: any }) {
  if (!wrappedData) return null;
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" className="w-full mt-4 bg-primary/5 dark:bg-primary/10 text-primary border-primary/20 hover:bg-primary/10 hover:text-primary">
          <Star className="w-4 h-4 mr-2" /> My Food Journey 🏆
        </Button>
      </DialogTrigger>
      <DialogContent className="w-[92vw] sm:max-w-md mx-auto rounded-[2rem] sm:rounded-[2rem] p-0 overflow-hidden bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-900 dark:from-emerald-800 dark:via-emerald-900 dark:to-teal-950 border-none shadow-[0_20px_50px_rgba(4,47,46,0.6)]">
        <div className="p-6 text-center text-white relative">
          <div className="absolute top-0 right-0 p-4 opacity-20 rotate-12 text-6xl select-none pointer-events-none">✨</div>
          <div className="absolute bottom-0 left-0 p-4 opacity-20 -rotate-12 text-6xl select-none pointer-events-none">🍔</div>

          <h2 className="text-3xl font-black tracking-tight mb-6 text-white drop-shadow-md">
            Mom's Kitchen Wrapped
          </h2>

          <div className="space-y-4 relative z-10">
            <div className="bg-white/10 rounded-2xl p-4 backdrop-blur-xl border border-white/10 border-t-white/40 shadow-xl drop-shadow-sm">
              <div className="text-4xl font-black drop-shadow-md">{wrappedData.totalMeals}</div>
              <div className="text-sm font-semibold uppercase tracking-wider opacity-90 mt-1">Total Meals Eaten</div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="bg-white/10 rounded-2xl p-4 backdrop-blur-xl border border-white/10 border-t-white/40 shadow-xl drop-shadow-sm">
                <div className="text-2xl font-black drop-shadow-md">{wrappedData.favoriteMeal}</div>
                <div className="text-[10px] font-semibold uppercase tracking-wider opacity-90 mt-1">Favorite Meal</div>
              </div>
              <div className="bg-white/10 rounded-2xl p-4 backdrop-blur-xl border border-white/10 border-t-white/40 shadow-xl drop-shadow-sm">
                <div className="text-2xl font-black drop-shadow-md">{wrappedData.uniqueDays}</div>
                <div className="text-[10px] font-semibold uppercase tracking-wider opacity-90 mt-1">Days Visited</div>
              </div>
            </div>

            <div className="bg-white/20 rounded-2xl p-5 backdrop-blur-xl border border-white/20 border-t-white/50 shadow-2xl mt-2 drop-shadow-md">
              <div className="text-xs uppercase tracking-widest font-bold opacity-90 mb-1">Estimated Savings</div>
              <div className="text-4xl font-black text-emerald-50 drop-shadow-lg">
                ₹{wrappedData.savings.toLocaleString('en-IN')}
              </div>
              <div className="text-xs opacity-80 mt-2 font-medium">Compared to eating out every meal!</div>
            </div>
          </div>

          <p className="text-xs text-white/70 mt-6 font-medium">Thanks for being a great messmate! 🎉</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
