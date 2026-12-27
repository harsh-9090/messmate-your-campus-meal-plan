import { createFileRoute, Outlet, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/lib/messmate/auth";
import { AdminShell } from "@/components/admin/AdminShell";

export const Route = createFileRoute("/admin")({
  component: AdminLayout,
});

function AdminLayout() {
  const user = useAuth((s) => s.user);
  const _hasHydrated = useAuth((s) => s._hasHydrated);
  const navigate = useNavigate();

  useEffect(() => {
    if (!_hasHydrated) return;
    if (!user || user.role !== "admin") navigate({ to: "/login" });
  }, [user, _hasHydrated, navigate]);

  if (!_hasHydrated || user?.role !== "admin") return null;

  return (
    <AdminShell>
      <Outlet />
    </AdminShell>
  );
}
