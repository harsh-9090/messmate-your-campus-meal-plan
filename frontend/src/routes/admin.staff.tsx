import { AdminDialogContent } from "@/components/admin/AdminDialog";
import { StatusBadge, TextField, EmptyRecords } from "@/components/admin/RecordControls";
import { ModulePage, ModuleRead } from "@/components/admin/ModulePage";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { accountPasswordError, passwordHint } from "@/components/admin/password";
import { authApi, staffApi } from "@/lib/messmate/api";
import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Dialog, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { UserPlus, Shield, UserCog, Mail, Phone, Trash2, Edit, Loader2 } from "lucide-react";
import { toast } from "sonner";
import type { Member } from "@/lib/messmate/types";
import { useAuth } from "@/lib/messmate/auth";
import { ConfirmDialog } from "@/components/messmate/ConfirmDialog";

export const Route = createFileRoute("/admin/staff")({
  head: () => ({ meta: [{ title: "Staff Management - Mom's Kitchen Admin" }] }),
  component: StaffPage,
});

function StaffPage() {
  const qc = useQueryClient();
  const currentUser = useAuth((state) => state.user);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<Member | null>(null);
  const [deletingStaff, setDeletingStaff] = useState<Member | null>(null);

  const staffQ = useQuery({
    queryKey: ["staff"],
    queryFn: () => staffApi.list(),
  });

  const deleteM = useMutation({
    mutationFn: (id: string) => staffApi.remove(id),
    onSuccess: () => {
      setDeletingStaff(null);
      toast.success("Account deleted");
      qc.invalidateQueries({ queryKey: ["staff"] });
    },
    onError: (e) => toast.error(e?.message ?? "Failed"),
  });

  return (
    <ModulePage
      title="Staff Management"
      description="Manage team accounts and their access to kitchen operations."
      actions={
        <Button onClick={() => setIsAddOpen(true)} className="gap-2 ">
          <UserPlus className="h-4 w-4" /> Add Team Member
        </Button>
      }
    >
      <ModuleRead query={staffQ} label="Team directory">
        <Card className="overflow-hidden border-border/50 bg-card shadow-sm">
          <Table regionLabel="Team directory" containerClassName="hidden md:block">
            <TableHeader className="bg-muted/30">
              <TableRow>
                <TableHead>Team Member</TableHead>
                <TableHead>Contact Info</TableHead>
                <TableHead>Role</TableHead>
                <TableHead className="w-24 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {staffQ.isLoading ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-32 text-center text-muted-foreground">
                    <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary/50" />
                  </TableCell>
                </TableRow>
              ) : staffQ.data?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-32 text-center text-muted-foreground">
                    <EmptyRecords>No accounts found.</EmptyRecords>
                  </TableCell>
                </TableRow>
              ) : (
                staffQ.data?.map((s) => (
                  <TableRow key={s.memberId}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex h-9 w-9 items-center justify-center rounded-full ${s.role === "admin" ? "bg-secondary text-secondary-foreground" : "bg-emerald-100 text-emerald-600"}`}
                        >
                          {s.role === "admin" ? (
                            <Shield className="h-4 w-4" />
                          ) : (
                            <UserCog className="h-4 w-4" />
                          )}
                        </div>
                        <div className="flex flex-col">
                          <span className="font-bold">
                            {s.name}{" "}
                            {s.memberId === currentUser?.id && (
                              <Badge variant="secondary" className="ml-1 text-[10px]">
                                You
                              </Badge>
                            )}
                          </span>
                          <span className="text-[10px] text-muted-foreground uppercase tracking-wider">
                            {s.memberId}
                          </span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Mail className="h-3 w-3" /> {s.email}
                        </div>
                        {s.mobile && (
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Phone className="h-3 w-3 shrink-0" />
                            <a
                              href={`tel:${s.mobile}`}
                              className="hover:underline hover:text-primary transition-colors"
                            >
                              {s.mobile}
                            </a>
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <StatusBadge tone={s.role === "admin" ? "neutral" : "info"}>
                        {s.role}
                      </StatusBadge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 hover:bg-primary/10"
                          aria-label={`Edit ${s.name}`}
                          onClick={() => setEditingStaff(s)}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive hover:bg-destructive/10"
                          disabled={s.memberId === currentUser?.id}
                          aria-label={`Delete ${s.name}`}
                          onClick={() => setDeletingStaff(s)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>

          {/* Mobile Card View */}
          <div className="module-record-list md:hidden">
            {staffQ.isLoading ? (
              <div className="py-10 text-center">
                <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary/50" />
              </div>
            ) : staffQ.data?.length === 0 ? (
              <div className="py-8 text-center text-muted-foreground">
                <EmptyRecords>No accounts found.</EmptyRecords>
              </div>
            ) : (
              staffQ.data?.map((s) => (
                <div
                  key={s.memberId}
                  className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-sm relative"
                >
                  {s.memberId === currentUser?.id && (
                    <Badge variant="secondary" className="absolute top-3 right-3 text-[10px]">
                      You
                    </Badge>
                  )}
                  <div className="flex items-center gap-3 border-b pb-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${s.role === "admin" ? "bg-secondary text-secondary-foreground" : "bg-emerald-100 text-emerald-600"}`}
                    >
                      {s.role === "admin" ? (
                        <Shield className="h-5 w-5" />
                      ) : (
                        <UserCog className="h-5 w-5" />
                      )}
                    </div>
                    <div>
                      <div className="font-bold">{s.name}</div>
                      <div className="text-[10px] text-muted-foreground uppercase tracking-wider">
                        {s.memberId}
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-2 text-sm">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Mail className="h-4 w-4 shrink-0" />{" "}
                      <span className="truncate">{s.email}</span>
                    </div>
                    {s.mobile && (
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Phone className="h-4 w-4 shrink-0" />
                        <a
                          href={`tel:${s.mobile}`}
                          className="hover:underline hover:text-primary transition-colors"
                        >
                          {s.mobile}
                        </a>
                      </div>
                    )}
                    <div className="mt-1">
                      <StatusBadge tone={s.role === "admin" ? "neutral" : "info"}>
                        {s.role}
                      </StatusBadge>
                    </div>
                  </div>

                  <div className="mt-2 flex justify-end gap-2 pt-2 border-t">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 w-8 p-0"
                      aria-label={`Edit ${s.name}`}
                      onClick={() => setEditingStaff(s)}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 w-8 p-0 border-destructive text-destructive hover:bg-destructive/10"
                      disabled={s.memberId === currentUser?.id}
                      aria-label={`Delete ${s.name}`}
                      onClick={() => setDeletingStaff(s)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </ModuleRead>
      <StaffDialog open={isAddOpen} onOpenChange={setIsAddOpen} />
      <StaffDialog
        open={!!editingStaff}
        onOpenChange={(open) => !open && setEditingStaff(null)}
        staff={editingStaff}
      />
      <ConfirmDialog
        isOpen={deletingStaff !== null}
        onClose={() => setDeletingStaff(null)}
        onConfirm={() => {
          if (deletingStaff) {
            deleteM.mutate(deletingStaff.memberId);
          }
        }}
        title="Delete Staff Account?"
        description={
          deletingStaff
            ? `Are you sure you want to permanently delete the account of ${deletingStaff.name} (${deletingStaff.role})? This action cannot be undone.`
            : ""
        }
        confirmText="Delete"
        isPending={deleteM.isPending}
      />
    </ModulePage>
  );
}

function StaffDialog({
  open,
  onOpenChange,
  staff,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  staff?: Member | null;
}) {
  const qc = useQueryClient();
  const [formData, setFormData] = useState({
    memberId: "",
    name: "",
    email: "",
    mobile: "",
    password: "",
    role: "staff" as "staff" | "admin",
  });

  const [attempted, setAttempted] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState("");
  const [otp, setOtp] = useState("");
  const passwordError =
    staff && !formData.password ? undefined : accountPasswordError(formData.password);
  const email = formData.email.trim().toLowerCase();
  const changingEmail = !!staff && email !== staff.email.trim().toLowerCase();

  // Sync form data when dialog opens or staff changes
  useEffect(() => {
    if (open) {
      setAttempted(false);
      setOtp("");
      setVerificationEmail("");
      if (staff) {
        setFormData({
          memberId: staff.memberId || "",
          name: staff.name || "",
          email: staff.email || "",
          mobile: staff.mobile || "",
          password: "",
          role: (staff.role as "staff" | "admin") || "staff",
        });
      } else {
        setFormData({ memberId: "", name: "", email: "", mobile: "", password: "", role: "staff" });
      }
    }
  }, [open, staff]);

  const requestCode = useMutation({
    mutationFn: () => authApi.requestEmailOTP(email, staff!.memberId, formData.name),
    onSuccess: () => {
      setOtp("");
      setVerificationEmail(email);
      requestAnimationFrame(() => document.getElementById("staff-email-code")?.focus());
    },
    onError: (e) => toast.error(e.message),
  });
  const mutation = useMutation({
    mutationFn: () => {
      const data = {
        ...formData,
        password: formData.password || undefined,
        otp: changingEmail ? otp : undefined,
      };
      return staff ? staffApi.update(staff.memberId, data) : staffApi.create(data);
    },
    onSuccess: () => {
      toast.success(staff ? "Account updated" : "Team member added");
      qc.invalidateQueries({ queryKey: ["staff"] });
      onOpenChange(false);
      setFormData({ memberId: "", name: "", email: "", mobile: "", password: "", role: "staff" });
    },
    onError: (e) => toast.error(e?.message ?? "Operation failed"),
  });

  const pending = mutation.isPending || requestCode.isPending;
  const needsCode = changingEmail && verificationEmail !== email;
  return (
    <Dialog open={open} onOpenChange={(value) => !pending && onOpenChange(value)}>
      <AdminDialogContent aria-describedby={undefined} className="sm:max-w-md w-[95vw] rounded-2xl">
        <DialogHeader>
          <DialogTitle>{staff ? "Edit Team Member" : "Add Team Member"}</DialogTitle>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (pending) return;
            setAttempted(true);
            if (passwordError) {
              document.getElementById("staff-password")?.focus();
              return;
            }
            if (needsCode) requestCode.mutate();
            else mutation.mutate();
          }}
        >
          <fieldset disabled={pending} className="grid min-w-0 gap-4 py-4">
            {staff ? (
              <TextField
                id="staff-staff-id-unique"
                label="Staff ID (Unique)"
                placeholder="STAFF01"
                value={formData.memberId}
                onChange={(e) =>
                  setFormData({ ...formData, memberId: e.target.value.toUpperCase() })
                }
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                A staff ID will be assigned when the account is created.
              </p>
            )}
            <TextField
              id="staff-full-name"
              label="Full name"
              required
              placeholder="John Doe"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />
            <TextField
              id="staff-email-address"
              label="Email address"
              required
              type="email"
              placeholder="john@example.com"
              value={formData.email}
              onChange={(e) => {
                setVerificationEmail("");
                setOtp("");
                setFormData({ ...formData, email: e.target.value });
              }}
            />
            {changingEmail && !needsCode && (
              <div className="space-y-2">
                <TextField
                  id="staff-email-code"
                  label="Email verification code"
                  autoComplete="one-time-code"
                  required
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => requestCode.mutate()}
                >
                  Resend code
                </Button>
              </div>
            )}
            <TextField
              id="staff-mobile-number"
              label="Mobile number"
              placeholder="9988776655"
              value={formData.mobile}
              onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
            />
            <TextField
              id="staff-password"
              error={attempted ? passwordError : undefined}
              aria-describedby="staff-password-hint"
              label={staff ? "Reset password (optional)" : "Password"}
              required={!staff}
              type="password"
              placeholder="••••••••"
              autoComplete="new-password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
            />
            <p id="staff-password-hint" className="-mt-2 text-xs text-muted-foreground">
              {attempted && passwordError ? null : passwordHint}
            </p>
            <div className="grid gap-2">
              <span id="staff-role-label" className="text-sm font-medium">
                Role
              </span>
              <div className="flex gap-2" role="group" aria-labelledby="staff-role-label">
                <Button
                  type="button"
                  aria-pressed={formData.role === "staff"}
                  variant={formData.role === "staff" ? "default" : "outline"}
                  className="flex-1 gap-2"
                  onClick={() => setFormData({ ...formData, role: "staff" })}
                >
                  <UserCog className="h-4 w-4" /> Staff
                </Button>
                <Button
                  type="button"
                  aria-pressed={formData.role === "admin"}
                  variant={formData.role === "admin" ? "default" : "outline"}
                  className="flex-1 gap-2"
                  onClick={() => setFormData({ ...formData, role: "admin" })}
                >
                  <Shield className="h-4 w-4" /> Admin
                </Button>
              </div>
            </div>
          </fieldset>
          <DialogFooter>
            <Button
              type="button"
              disabled={pending}
              variant="ghost"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {needsCode
                ? "Send verification code"
                : changingEmail
                  ? "Verify & save"
                  : staff
                    ? "Save Changes"
                    : "Create Account"}
            </Button>
          </DialogFooter>
        </form>
      </AdminDialogContent>
    </Dialog>
  );
}
