import { passwordChecks } from "@/components/auth/passwordChecks";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useRef, useEffect, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Camera } from "lucide-react";
import { authApi, configApi, ApiError } from "@/lib/messmate/api";
import { todayISO } from "@/lib/messmate/dateHelpers";
import { ImageUploadDialog } from "@/components/messmate/ImageUploadDialog";
import { LandingButton } from "@/components/landing/primitives";
import {
  AuthField,
  FormHeading,
  FormError,
  PasswordRequirements,
} from "@/components/auth/AuthFields";
import { authStyles } from "@/components/auth/authStyles";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { RegistrationStepper } from "@/components/auth/RegistrationStepper";

export const Route = createFileRoute("/register")({
  head: () => ({
    links: authStyles,
    meta: [
      { title: "Register - Mom's Kitchen" },
      { name: "description", content: "Create your student account for the mess." },
    ],
  }),
  component: RegisterPage,
});

function RegisterPage() {
  const [error, setError] = useState("");
  const photoTrigger = useRef<HTMLButtonElement>(null);
  const stepHeading = useRef<HTMLDivElement>(null);
  const previousStep = useRef(1);
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    mobile: "",
    college: "",
    dob: "",
    password: "",
    confirmPassword: "",
    planId: "",
    startDate: "",
    photoUrl: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [showPhotoDialog, setShowPhotoDialog] = useState(false);

  const checks = passwordChecks(formData.password);
  const allPassed = checks.every(([, passed]) => passed);
  useEffect(() => {
    if (previousStep.current !== step || success) {
      stepHeading.current?.focus();
      previousStep.current = step;
    }
  }, [step, success]);
  const update = (key: keyof typeof formData, value: string) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
    setError("");
  };
  const {
    data: plans,
    isLoading: loadingPlans,
    isError: planError,
    refetch,
  } = useQuery({
    queryKey: ["plans"],
    queryFn: () => configApi.listPlans(),
  });

  const handleNext = () => {
    setError("");
    if (step === 1) {
      if (!formData.photoUrl) {
        setError("A clear profile photo is mandatory for your mess ID.");
        return;
      }
      if (
        !formData.name.trim() ||
        !formData.email.trim() ||
        !formData.mobile.trim() ||
        !formData.college.trim() ||
        !formData.dob.trim()
      ) {
        setError("Please fill in all personal details");
        return;
      }
      if (formData.mobile.length !== 10) {
        setError("Please enter a valid 10-digit mobile number");
        return;
      }
      setStep(2);
    } else if (step === 2) {
      if (!formData.planId) {
        setError("Please select a meal plan");
        return;
      }
      if (!formData.startDate) {
        setError("Please select a plan start date");
        return;
      }
      setStep(3);
    }
  };

  const handleBack = () => {
    setError("");
    setStep((s) => Math.max(1, s - 1));
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError("");
    if (!formData.planId || !formData.startDate) {
      setError("Please select a meal plan and start date");
      return;
    }
    if (!formData.college.trim() || !formData.dob.trim()) {
      setError("Please fill in all mandatory fields (College and Date of Birth)");
      return;
    }
    if (!allPassed) {
      setError("Password must meet all security requirements");
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setSubmitting(true);
    try {
      const { name, email, mobile, college, dob, password, planId, startDate, photoUrl } = formData;
      const data = { name, email, mobile, college, dob, password, planId, startDate, photoUrl };
      await authApi.register(data);
      setSuccess(true);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Registration failed";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (success)
    return (
      <AuthLayout joining>
        <div ref={stepHeading} tabIndex={-1}>
          <FormHeading title="Registration sent!">
            Visit the mess office with your ID to verify your details and pay your subscription.
            Once activated, your meal pass will be in your member account.
          </FormHeading>
        </div>
        <LandingButton asChild>
          <Link to="/login">
            Go to sign in <ArrowRight aria-hidden="true" />
          </Link>
        </LandingButton>
      </AuthLayout>
    );
  const selectedPlan = plans?.find((plan) => plan.planId === formData.planId);
  return (
    <AuthLayout joining>
      <RegistrationStepper step={step} />
      <div ref={stepHeading} tabIndex={-1}>
        <FormHeading
          title={
            ["Let’s get to know you.", "Choose your meal plan.", "Secure your account."][step - 1]
          }
        >
          {
            [
              "Add your details for your student membership.",
              "Pick a plan and the date you’d like to start.",
              "Set the password you’ll use with your Member ID or email.",
            ][step - 1]
          }
        </FormHeading>
      </div>
      <form
        className="auth-form"
        onSubmit={
          step === 3
            ? handleRegister
            : (e) => {
                e.preventDefault();
                handleNext();
              }
        }
        aria-busy={submitting}
      >
        <div className="auth-step" key={step}>
          {step === 1 && (
            <>
              <button
                ref={photoTrigger}
                className="auth-photo-button"
                type="button"
                onClick={() => setShowPhotoDialog(true)}
                aria-haspopup="dialog"
              >
                <span className="auth-photo-circle">
                  {formData.photoUrl ? (
                    <img src={formData.photoUrl} alt="Your profile" />
                  ) : (
                    <Camera aria-hidden="true" />
                  )}
                </span>
                <span>
                  <strong>
                    {formData.photoUrl ? "Change profile photo" : "Add profile photo"}
                  </strong>
                  <small>A clear photo for your mess ID.</small>
                </span>
              </button>
              <AuthField
                id="name"
                label="Full name"
                autoComplete="name"
                required
                value={formData.name}
                onChange={(e) => update("name", e.target.value)}
              />
              <div className="auth-pair">
                <AuthField
                  id="mobile"
                  label="Mobile number"
                  type="tel"
                  autoComplete="tel-national"
                  inputMode="numeric"
                  required
                  maxLength={10}
                  pattern="[0-9]{10}"
                  placeholder="10-digit number"
                  value={formData.mobile}
                  onChange={(e) => update("mobile", e.target.value.replace(/\D/g, "").slice(0, 10))}
                />
                <AuthField
                  id="email"
                  label="Email address"
                  type="email"
                  autoComplete="email"
                  required
                  value={formData.email}
                  onChange={(e) => update("email", e.target.value)}
                />
              </div>
              <div className="auth-pair">
                <AuthField
                  id="college"
                  label="College name"
                  autoComplete="organization"
                  required
                  value={formData.college}
                  onChange={(e) => update("college", e.target.value)}
                />
                <AuthField
                  id="dob"
                  label="Date of birth"
                  type="date"
                  autoComplete="bday"
                  required
                  value={formData.dob}
                  onChange={(e) => update("dob", e.target.value)}
                />
              </div>
            </>
          )}
          {step === 2 && (
            <>
              <div className="auth-field">
                <label htmlFor="planId">Meal plan</label>
                <select
                  id="planId"
                  name="planId"
                  required
                  disabled={loadingPlans}
                  value={formData.planId}
                  onChange={(e) => update("planId", e.target.value)}
                >
                  <option value="">{loadingPlans ? "Loading plans…" : "Select a meal plan"}</option>
                  {plans?.map((p) => (
                    <option key={p.planId} value={p.planId}>
                      {p.label} · ₹{p.pricePerMonth} · {p.dietType || "Veg"} · {p.meals.join(", ")}
                    </option>
                  ))}
                </select>
                {planError ? (
                  <button type="button" className="auth-text" onClick={() => void refetch()}>
                    Retry loading plans
                  </button>
                ) : selectedPlan ? (
                  <p className="auth-note">
                    {selectedPlan.meals.join(" · ")} · {selectedPlan.dietType || "Veg"}
                  </p>
                ) : !loadingPlans && !plans?.length ? (
                  <p className="auth-note">No plans are available.</p>
                ) : null}
              </div>
              <AuthField
                id="startDate"
                label="Plan start date"
                type="date"
                required
                min={todayISO()}
                value={formData.startDate}
                onChange={(e) => update("startDate", e.target.value)}
              />
            </>
          )}
          {step === 3 && (
            <>
              <AuthField
                id="pw"
                name="password"
                label="Password"
                type="password"
                autoComplete="new-password"
                required
                aria-describedby="password-rules"
                value={formData.password}
                onChange={(e) => update("password", e.target.value)}
              />
              <AuthField
                id="cpw"
                name="confirmPassword"
                label="Confirm password"
                type="password"
                autoComplete="new-password"
                required
                value={formData.confirmPassword}
                onChange={(e) => update("confirmPassword", e.target.value)}
              />
              <PasswordRequirements checks={checks} />
            </>
          )}
        </div>
        <FormError message={error} />
        <div className="auth-actions">
          {step > 1 && (
            <LandingButton
              variant="secondary"
              type="button"
              disabled={submitting}
              onClick={handleBack}
            >
              Back
            </LandingButton>
          )}
          <LandingButton
            key={step}
            type="submit"
            disabled={submitting || (step === 3 && formData.password.length > 0 && !allPassed)}
          >
            {step < 3 ? "Continue" : submitting ? "Submitting…" : "Apply for membership"}
            <ArrowRight aria-hidden="true" />
          </LandingButton>
        </div>
      </form>
      <p className="auth-footer">
        Already a member? <Link to="/login">Sign in</Link>
      </p>
      {showPhotoDialog && (
        <ImageUploadDialog
          registration
          returnFocusRef={photoTrigger}
          title="Profile photo"
          onClose={() => {
            setShowPhotoDialog(false);
          }}
          onUploadSuccess={(url) => update("photoUrl", url)}
        />
      )}
    </AuthLayout>
  );
}
