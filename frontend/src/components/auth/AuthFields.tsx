import type { passwordChecks } from "./passwordChecks";
import { useState, type ComponentProps, type ReactNode } from "react";
import { Check, Eye, EyeOff, Minus } from "lucide-react";

type FieldProps = ComponentProps<"input"> & { id: string; label: string; action?: ReactNode };

export function AuthField({ id, label, action, type, name = id, ...props }: FieldProps) {
  const [visible, setVisible] = useState(false);
  const [validation, setValidation] = useState("");
  const describedBy =
    [props["aria-describedby"], validation && `${id}-error`].filter(Boolean).join(" ") || undefined;
  const secret = type === "password";
  return (
    <div className="auth-field">
      <div className="auth-field-label">
        <label htmlFor={id}>{label}</label>
        {action}
      </div>
      <div className="auth-input-wrap">
        <input
          id={id}
          name={name}
          type={secret && visible ? "text" : type}
          data-secret={secret || undefined}
          {...props}
          aria-describedby={describedBy}
          aria-invalid={validation ? true : props["aria-invalid"]}
          onInvalid={(event) => {
            setValidation(event.currentTarget.validationMessage);
            props.onInvalid?.(event);
          }}
          onChange={(event) => {
            if (validation) setValidation(event.currentTarget.validationMessage);
            props.onChange?.(event);
          }}
        />
        {secret && (
          <button
            className="auth-eye"
            type="button"
            aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
            aria-controls={id}
            onClick={() => setVisible(!visible)}
          >
            {visible ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        )}
      </div>
      {validation && (
        <p className="auth-error" id={`${id}-error`}>
          {validation}
        </p>
      )}
    </div>
  );
}

function focusHeading(element: HTMLHeadingElement | null) {
  element?.focus();
}

export function FormHeading({
  title,
  children,
  focusOnMount = false,
}: {
  title: string;
  children: ReactNode;
  focusOnMount?: boolean;
}) {
  return (
    <div className="auth-intro">
      <h1 ref={focusOnMount ? focusHeading : undefined} tabIndex={focusOnMount ? -1 : undefined}>
        {title}
      </h1>
      <p>{children}</p>
    </div>
  );
}

export function FormError({ message }: { message: string }) {
  return message ? (
    <p role="alert" className="auth-error">
      {message}
    </p>
  ) : null;
}

export function PasswordRequirements({ checks }: { checks: ReturnType<typeof passwordChecks> }) {
  return (
    <div className="auth-rules" id="password-rules">
      <strong>Password requirements</strong>
      <ul>
        {checks.map(([label, passed]) => (
          <li key={label}>
            {passed ? (
              <Check aria-hidden="true" size={15} />
            ) : (
              <Minus aria-hidden="true" size={15} />
            )}
            <span className="sr-only">{passed ? "Met" : "Needed"}: </span>
            {label}
          </li>
        ))}
      </ul>
    </div>
  );
}
