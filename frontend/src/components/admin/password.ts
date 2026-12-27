import { passwordChecks } from "@/components/auth/passwordChecks";

export const passwordHint =
  "Use 8 or more characters with uppercase and lowercase letters, a number and a symbol from @$!%*?&.";

export function accountPasswordError(password: string) {
  if (/[^A-Za-z0-9@$!%*?&]/.test(password)) {
    return "Use only English letters, numbers and these symbols @$!%*?&.";
  }
  return passwordChecks(password).every(([, passed]) => passed) ? undefined : passwordHint;
}
