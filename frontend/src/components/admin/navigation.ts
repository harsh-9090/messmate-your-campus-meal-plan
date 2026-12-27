import {
  BookOpen,
  CalendarClock,
  ChartPie,
  ChefHat,
  ClipboardList,
  Clock,
  CreditCard,
  FileChartColumn,
  LayoutDashboard,
  Megaphone,
  ScanLine,
  Settings,
  SlidersHorizontal,
  Star,
  Ticket,
  UserCog,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

interface Destination {
  to: string;
  label: string;
  icon: LucideIcon;
  title?: string;
}

export const navigation: { group: string; items: Destination[] }[] = [
  { group: "Workspace", items: [{ to: "/admin", label: "Dashboard", icon: LayoutDashboard }] },
  {
    group: "People & memberships",
    items: [
      { to: "/admin/members", label: "Members", icon: Users },
      { to: "/admin/renewals", label: "Renewals", title: "Pending Renewals", icon: CalendarClock },
      { to: "/admin/expiring", label: "Expiring Soon", icon: Clock },
      { to: "/admin/guest-passes", label: "Guest Passes", icon: Ticket },
    ],
  },
  {
    group: "Kitchen operations",
    items: [
      { to: "/admin/menu", label: "Menu Planner", icon: BookOpen },
      { to: "/admin/headcount", label: "Kitchen Forecast", icon: ChefHat },
      { to: "/staff/scanner", label: "QR Scanner", icon: ScanLine },
      { to: "/admin/scan-logs", label: "Scan Logs", icon: ClipboardList },
    ],
  },
  {
    group: "Finance & insights",
    items: [
      { to: "/admin/payments", label: "Payments", icon: CreditCard },
      { to: "/admin/finance", label: "Finance", title: "Finance & Analytics", icon: Wallet },
      { to: "/admin/analytics", label: "Member Analytics", icon: ChartPie },
      { to: "/admin/reports", label: "Reports", icon: FileChartColumn },
      { to: "/admin/feedback", label: "Food Feedback", title: "Food Quality Feedback", icon: Star },
    ],
  },
  {
    group: "Administration",
    items: [
      { to: "/admin/notifications", label: "Announcements", icon: Megaphone },
      { to: "/admin/staff", label: "Staff", title: "Staff Management", icon: UserCog },
      { to: "/admin/plan-config", label: "Plan Configuration", icon: SlidersHorizontal },
      { to: "/admin/settings", label: "Settings", icon: Settings },
    ],
  },
];
export const destinations = navigation.flatMap(({ items }) => items);
