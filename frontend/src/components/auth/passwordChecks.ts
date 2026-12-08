export function passwordChecks(password: string) {
  return [
    ["At least 8 characters", password.length >= 8],
    ["One uppercase letter", /[A-Z]/.test(password)],
    ["One lowercase letter", /[a-z]/.test(password)],
    ["One number", /\d/.test(password)],
    ["One special character (@$!%*?&)", /[@$!%*?&]/.test(password)],
  ] as const;
}
