import { History, Home, QrCode, User, UtensilsCrossed, type LucideIcon } from "lucide-react";

export type StudentView = "home" | "meals" | "pass" | "history" | "profile";

export interface StudentNavItem {
  id: StudentView;
  label: string;
  mobileLabel: string;
  description: string;
  icon: LucideIcon;
  isPrimary?: boolean;
}

export const STUDENT_NAV_ITEMS: StudentNavItem[] = [
  {
    id: "home",
    label: "Home",
    mobileLabel: "Home",
    description: "Today's menu, live meal status, and updates",
    icon: Home,
  },
  {
    id: "meals",
    label: "Meals",
    mobileLabel: "Meals",
    description: "Vacation mode, paused days, and menu",
    icon: UtensilsCrossed,
  },
  {
    id: "pass",
    label: "My Pass",
    mobileLabel: "My Pass",
    description: "Digital QR meal pass and guest tickets",
    icon: QrCode,
    isPrimary: true,
  },
  {
    id: "history",
    label: "History",
    mobileLabel: "History",
    description: "Recent check-ins and Kitchen Wrapped",
    icon: History,
  },
  {
    id: "profile",
    label: "Profile",
    mobileLabel: "Profile",
    description: "Plan status, account details, and settings",
    icon: User,
  },
];

export function isStudentView(value: unknown): value is StudentView {
  return (
    value === "home" ||
    value === "meals" ||
    value === "pass" ||
    value === "history" ||
    value === "profile"
  );
}
