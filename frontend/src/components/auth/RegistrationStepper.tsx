import { Check } from "lucide-react";

export function RegistrationStepper({ step }: { step: number }) {
  return (
    <ol className="auth-stepper" aria-label="Registration progress">
      {["Details", "Meal plan", "Password"].map((label, i) => (
        <li key={label} data-done={i + 1 < step} aria-current={i + 1 === step ? "step" : undefined}>
          <span>
            {i + 1 < step ? (
              <>
                <Check size={15} aria-hidden="true" />
                <span className="sr-only">Completed</span>
              </>
            ) : (
              i + 1 + "."
            )}{" "}
            {label}
          </span>
        </li>
      ))}
    </ol>
  );
}
