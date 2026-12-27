import { accountPasswordError, passwordHint } from "@/components/admin/password";
import { AdminDialogContent } from "@/components/admin/AdminDialog";
import {
  RecordSearch,
  RecordPagination,
  TextField,
  StatusBadge,
  SortDirection,
  EmptyRecords,
} from "@/components/admin/RecordControls";
import { Table } from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ModulePage, ModuleRead } from "@/components/admin/ModulePage";
import { createFileRoute } from "@tanstack/react-router";
import React, { Suspense, lazy, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { membersApi, configApi, authApi } from "@/lib/messmate/api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";

import {
  MoreHorizontal,
  Plus,
  RefreshCw,
  Trash2,
  Edit3,
  Loader2,
  Download,
  CreditCard,
  Gift,
  FileText,
  UserX,
  UserCheck,
  AlertTriangle,
} from "lucide-react";
import { PlanBadge, PlanIcons } from "@/components/messmate/PlanBadge";
import { todayISO, daysRemaining, formatDate, addDaysISO } from "@/lib/messmate/dateHelpers";
import { MEALS } from "@/lib/messmate/constants";
import type { Meal, Member, Plan } from "@/lib/messmate/types";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import { ConfirmDialog } from "@/components/messmate/ConfirmDialog";
import { useSSE } from "@/lib/messmate/useSSE";
const ViewMemberDialog = lazy(() =>
  import("@/components/messmate/MemberAdminDialogs").then((m) => ({ default: m.ViewMemberDialog })),
);
const RenewMemberDialog = lazy(() =>
  import("@/components/messmate/MemberAdminDialogs").then((m) => ({
    default: m.RenewMemberDialog,
  })),
);
const RecordPaymentDialog = lazy(() =>
  import("@/components/messmate/MemberAdminDialogs").then((m) => ({
    default: m.RecordPaymentDialog,
  })),
);

import { PAYMENT_METHODS } from "@/lib/messmate/constants";

export const Route = createFileRoute("/admin/members")({
  head: () => ({ meta: [{ title: "Members - Mom's Kitchen Admin" }] }),
  component: MembersPage,
});

function BirthdayCard({ birthdays }: { birthdays: Member[] }) {
  const [expanded, setExpanded] = useState(false);

  const namesText = expanded
    ? birthdays.map((m) => m.name).join(", ")
    : birthdays.length > 3
      ? `${birthdays
          .slice(0, 3)
          .map((m) => m.name)
          .join(", ")} `
      : birthdays.map((m) => m.name).join(", ");

  return (
    <Card className="bg-secondary/50 p-4">
      <div className="flex items-start gap-4">
        <div className="h-10 w-10 rounded-full bg-secondary flex items-center justify-center shrink-0">
          <Gift className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h3 className="font-semibold text-pink-800 dark:text-pink-300">Today's Birthdays 🎂</h3>
          <p className="text-sm text-pink-700/80 dark:text-pink-400/80 mt-1">
            Wish a happy birthday to:{" "}
            <span className="font-medium text-pink-900 dark:text-pink-200">{namesText}</span>
            {birthdays.length > 3 && !expanded && (
              <button
                type="button"
                onClick={() => setExpanded(true)}
                className="font-semibold text-primary dark:text-pink-300 hover:underline active:opacity-70 transition-opacity"
              >
                and {birthdays.length - 3} others
              </button>
            )}
            {birthdays.length > 3 && expanded && (
              <>
                {" "}
                <button
                  type="button"
                  onClick={() => setExpanded(false)}
                  className="font-semibold text-primary dark:text-pink-300 hover:underline active:opacity-70 transition-opacity"
                >
                  (show less)
                </button>
              </>
            )}
          </p>
        </div>
      </div>
    </Card>
  );
}

function MembersPage() {
  useSSE();
  const isMobile = useIsMobile();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<
    "all" | "active" | "expired" | "unpaid" | "pending" | "left"
  >("all");
  const [planFilter, setPlanFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"created_at" | "member_id" | "expiry_date">("created_at");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Member | null>(null);
  const [renewing, setRenewing] = useState<Member | null>(null);
  const [paying, setPaying] = useState<Member | null>(null);
  const [deletingMember, setDeletingMember] = useState<Member | null>(null);
  const [leavingMember, setLeavingMember] = useState<Member | null>(null);
  const [leaveReason, setLeaveReason] = useState("");
  const [reactivatingMember, setReactivatingMember] = useState<Member | null>(null);
  const [viewingMember, setViewingMember] = useState<Member | null>(null);
  const [page, setPage] = useState(1);

  // Bulk selection for expired members
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkLeavingOpen, setBulkLeavingOpen] = useState(false);
  const [bulkLeaveReason, setBulkLeaveReason] = useState("");

  const membersQ = useQuery({
    queryKey: ["members", { search, status, planFilter, sortBy, sortOrder, page }],
    queryFn: () =>
      membersApi.list({
        search,
        status,
        planId: planFilter === "all" ? undefined : planFilter,
        sortBy,
        sortOrder,
        page,
        limit: 50,
      }),
  });
  const plansQ = useQuery({ queryKey: ["plans"], queryFn: () => configApi.listPlans() });
  const birthdaysQ = useQuery({
    queryKey: ["birthdaysToday"],
    queryFn: () => membersApi.getBirthdaysToday(),
  });

  const members = useMemo(() => membersQ.data?.items ?? [], [membersQ.data?.items]);
  const plans = plansQ.data ?? [];
  const total = membersQ.data?.total ?? 0;

  // Only expired members can be selected for left mess
  const expiredMembersOnPage = useMemo(() => {
    return members.filter((m) => daysRemaining(m.subscription?.endDate) < 0 && !m.isLeft);
  }, [members]);

  const toggleOne = (id: string, checked: boolean) => {
    const next = new Set(selectedIds);
    if (checked) next.add(id);
    else next.delete(id);
    setSelectedIds(next);
  };

  const toggleAllExpired = (checked: boolean) => {
    const next = new Set(selectedIds);
    if (checked) {
      expiredMembersOnPage.forEach((m) => next.add(m.memberId));
    } else {
      expiredMembersOnPage.forEach((m) => next.delete(m.memberId));
    }
    setSelectedIds(next);
  };

  const selectedMemberList = useMemo(() => {
    return members.filter((m) => selectedIds.has(m.memberId));
  }, [members, selectedIds]);

  const totalSelectedDue = useMemo(() => {
    return selectedMemberList.reduce((sum, m) => sum + (m.subscription?.dueAmount || 0), 0);
  }, [selectedMemberList]);

  const selectedWithDuesCount = useMemo(() => {
    return selectedMemberList.filter(
      (m) => (m.subscription?.dueAmount || 0) > 0 || !m.subscription?.isPaid,
    ).length;
  }, [selectedMemberList]);

  const handleSearch = (v: string) => {
    setSearch(v);
    setSelectedIds(new Set());
    setPage(1);
  };
  const handleStatus = (v: typeof status) => {
    setStatus(v);
    setSelectedIds(new Set());
    if (v === "expired") {
      setSortBy("expiry_date");
      setSortOrder("desc");
    } else if (sortBy === "expiry_date") {
      setSortBy("created_at");
      setSortOrder("desc");
    }
    setPage(1);
  };
  const handlePlanFilter = (v: string) => {
    setPlanFilter(v);
    setSelectedIds(new Set());
    setPage(1);
  };

  const invalidate = () => qc.invalidateQueries({ queryKey: ["members"] });

  const [exporting, setExporting] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  const handleExportDuesPDF = async () => {
    setExportingPdf(true);
    try {
      const [{ exportDuesPdf }, dues] = await Promise.all([
        import("@/lib/messmate/exportDuesPdf"),
        membersApi.dues(),
      ]);
      exportDuesPdf(dues || []);
      toast.success("Expired & Dues PDF downloaded successfully!");
    } catch (err) {
      toast.error(err instanceof Error && err.message ? err.message : "Failed to export Dues PDF");
    } finally {
      setExportingPdf(false);
    }
  };

  const handleExportCSV = async () => {
    setExporting(true);
    try {
      const blob = await membersApi.exportCsv();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `messmate_members_${todayISO()}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success("Members data exported successfully!");
    } catch (err) {
      toast.error(
        err instanceof Error && err.message ? err.message : "Failed to export member records",
      );
    } finally {
      setExporting(false);
    }
  };

  const deleteM = useMutation({
    mutationFn: (id: string) => membersApi.remove(id),
    onSuccess: () => {
      toast.success("Member removed");
      invalidate();
    },
  });
  const markLeftM = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      membersApi.markLeft(id, { reason }),
    onSuccess: () => {
      toast.success("Member marked as left mess");
      setLeavingMember(null);
      setLeaveReason("");
      invalidate();
    },
    onError: (err) => {
      toast.error(err.message || "Failed to mark member as left");
    },
  });
  const reactivateM = useMutation({
    mutationFn: (id: string) => membersApi.reactivate(id),
    onSuccess: () => {
      toast.success("Member reactivated successfully");
      setReactivatingMember(null);
      invalidate();
    },
    onError: (err) => {
      toast.error(err.message || "Failed to reactivate member");
    },
  });
  const bulkMarkLeftM = useMutation({
    mutationFn: ({ ids, reason }: { ids: string[]; reason?: string }) =>
      membersApi.bulkMarkLeft(ids, { reason }),
    onSuccess: (data) => {
      toast.success(`${data.count || selectedIds.size} member(s) marked as left mess`);
      setSelectedIds(new Set());
      setBulkLeavingOpen(false);
      setBulkLeaveReason("");
      invalidate();
    },
    onError: (err) => {
      toast.error(err.message || "Failed to mark selected members as left mess");
    },
  });

  function memberActions(member: Member, expired: boolean, canRenew: boolean) {
    return (
      <div onClick={(event) => event.stopPropagation()}>
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button size="sm" variant="outline" aria-label={`Actions for ${member.name}`}>
              Actions <MoreHorizontal size={16} aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" aria-label={`Actions for ${member.name}`}>
            <DropdownMenuItem onSelect={() => setEditing(member)}>
              <Edit3 />
              Edit member
            </DropdownMenuItem>
            {!member.isLeft && !member.subscription.isPaid && (
              <DropdownMenuItem onSelect={() => setPaying(member)}>
                <CreditCard />
                Record payment
              </DropdownMenuItem>
            )}
            {!member.isLeft && (
              <DropdownMenuItem
                disabled={!canRenew}
                title={!canRenew ? "Available within two days of expiry" : undefined}
                onSelect={() => setRenewing(member)}
              >
                <RefreshCw />
                Renew membership
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            {member.isLeft ? (
              <DropdownMenuItem onSelect={() => setReactivatingMember(member)}>
                <UserCheck />
                Reactivate member
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem
                disabled={!expired}
                title={!expired ? "Available for expired memberships" : undefined}
                onSelect={() => {
                  setLeavingMember(member);
                  setLeaveReason("");
                }}
              >
                <UserX />
                Mark as left mess
              </DropdownMenuItem>
            )}
            <DropdownMenuItem
              className="text-destructive"
              onSelect={() => setDeletingMember(member)}
            >
              <Trash2 />
              Delete permanently
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    );
  }

  const birthdays = birthdaysQ.data ?? [];

  return (
    <ModulePage
      title="Members"
      description={
        membersQ.data ? `${total} matching member${total === 1 ? "" : "s"}` : "Membership directory"
      }
      actions={
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:gap-2 w-full sm:w-auto">
            <Button
              variant="outline"
              onClick={handleExportDuesPDF}
              disabled={exportingPdf}
              className="h-9 justify-center text-xs sm:text-sm shadow-sm"
            >
              {exportingPdf ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileText className="mr-1.5 h-3.5 w-3.5 text-destructive" />
              )}
              <span>Dues PDF</span>
            </Button>
            <Button
              variant="outline"
              onClick={handleExportCSV}
              disabled={exporting}
              className="h-9 justify-center text-xs sm:text-sm shadow-sm"
            >
              {exporting ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="mr-1.5 h-3.5 w-3.5" />
              )}
              <span>Export CSV</span>
            </Button>
          </div>
          <Button
            onClick={() => setAdding(true)}
            disabled={!plans.length}
            className="h-9 justify-center font-semibold shadow-sm w-full sm:w-auto"
          >
            <Plus className="mr-1.5 h-4 w-4" /> Add Member
          </Button>
        </div>
      }
    >
      <ModuleRead query={plansQ} label="Subscription plans" />
      {birthdays.length > 0 && <BirthdayCard birthdays={birthdays} />}

      <Card className="p-4 md:p-5">
        <div className="module-filter">
          <RecordSearch
            label="Search name or ID"
            placeholder="Search name or ID…"
            className="relative w-full sm:w-auto sm:min-w-64 sm:flex-1"
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:gap-2">
            <Select value={status} onValueChange={(v) => handleStatus(v as typeof status)}>
              <SelectTrigger aria-label="Membership status" className="w-full sm:w-[140px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="expired">Expired</SelectItem>
                <SelectItem value="unpaid">Unpaid</SelectItem>
                <SelectItem value="left">Left Mess</SelectItem>
              </SelectContent>
            </Select>

            <Select value={planFilter} onValueChange={handlePlanFilter}>
              <SelectTrigger aria-label="Subscription plan" className="w-full sm:w-[160px]">
                <SelectValue placeholder="Filter by Plan" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Plans</SelectItem>
                {plansQ.data?.map((p) => (
                  <SelectItem key={p.planId} value={p.planId}>
                    {p.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="col-span-2 sm:col-span-1">
              <Select
                value={`${sortBy}-${sortOrder}`}
                onValueChange={(val) => {
                  const [by, order] = val.split("-") as [typeof sortBy, typeof sortOrder];
                  setSortBy(by);
                  setSortOrder(order);
                  setPage(1);
                }}
              >
                <SelectTrigger aria-label="Sort members" className="w-full sm:w-[185px]">
                  <SortDirection order={sortOrder} />
                  <SelectValue placeholder="Sort By" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="created_at-desc">Newly Joined</SelectItem>
                  <SelectItem value="created_at-asc">Oldest Joined</SelectItem>
                  <SelectItem value="member_id-asc">Member ID: Low to High</SelectItem>
                  <SelectItem value="member_id-desc">Member ID: High to Low</SelectItem>
                  <SelectItem value="expiry_date-desc">Recently Expired (1d, 2d...)</SelectItem>
                  <SelectItem value="expiry_date-asc">Longest Expired</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
        {status === "pending" && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-3"
            disabled={membersQ.isFetching}
            onClick={() => void membersQ.refetch()}
          >
            <RefreshCw aria-hidden="true" />
            {membersQ.isFetching ? "Refreshing…" : "Refresh registrations"}
          </Button>
        )}
      </Card>

      {/* Floating Sticky Bulk Actions Bar */}
      {selectedIds.size > 0 && (
        <div className="module-sticky sticky z-20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-card/95 backdrop-blur-md p-4 shadow-lg animate-in fade-in slide-in-from-top-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-warning text-xs font-bold text-warning-foreground shadow-sm">
              {selectedIds.size}
            </span>
            <div>
              <div className="text-sm font-semibold text-foreground">
                {selectedIds.size} Expired Member{selectedIds.size > 1 ? "s" : ""} Selected
              </div>
              <div className="text-xs text-muted-foreground">
                Only expired members can be marked as left mess
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSelectedIds(new Set())}
              className="h-9 text-xs"
            >
              Clear Selection
            </Button>
            <Button
              size="sm"
              className="h-9 bg-warning hover:bg-warning/90 text-warning-foreground font-semibold text-xs shadow-sm flex-1 sm:flex-initial"
              onClick={() => {
                setBulkLeaveReason("");
                setBulkLeavingOpen(true);
              }}
            >
              <UserX className="mr-1.5 h-4 w-4" />
              Mark as Left Mess ({selectedIds.size})
            </Button>
          </div>
        </div>
      )}

      <ModuleRead query={membersQ} label="Member directory">
        <Card className="overflow-hidden">
          {isMobile ? (
            /* Mobile Card View */
            <div className="module-record-list">
              {members.length === 0 && (
                <div className="py-8 text-center text-sm text-muted-foreground">
                  <EmptyRecords>No members found</EmptyRecords>
                </div>
              )}
              {expiredMembersOnPage.length > 0 && (
                <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-muted/40 border text-xs">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="selectAllExpiredMobile"
                      checked={expiredMembersOnPage.every((m) => selectedIds.has(m.memberId))}
                      onCheckedChange={(checked) => toggleAllExpired(!!checked)}
                    />
                    <label
                      htmlFor="selectAllExpiredMobile"
                      className="font-medium cursor-pointer text-foreground select-none"
                    >
                      Select All Expired ({expiredMembersOnPage.length})
                    </label>
                  </div>
                  {selectedIds.size > 0 && (
                    <span className="font-semibold text-warning">{selectedIds.size} selected</span>
                  )}
                </div>
              )}
              {members.map((m) => {
                const left = daysRemaining(m.subscription.endDate);
                const expired = left < 0;
                const canRenew = expired || left <= 2;
                const startsIn = m.subscription.startDate
                  ? daysRemaining(m.subscription.startDate)
                  : 0;
                const startsInFuture = startsIn > 0;
                return (
                  <div
                    key={m.memberId}
                    className={cn(
                      "flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-sm cursor-pointer hover:border-primary/50 transition-colors",
                      selectedIds.has(m.memberId) && "border-amber-500/60 bg-amber-500/5",
                    )}
                    onClick={() => setViewingMember(m)}
                  >
                    <div className="flex items-start justify-between gap-2 border-b pb-3">
                      <div className="flex items-center gap-3">
                        {expired && !m.isLeft ? (
                          <div onClick={(e) => e.stopPropagation()} className="pt-0.5">
                            <Checkbox
                              checked={selectedIds.has(m.memberId)}
                              onCheckedChange={(c) => toggleOne(m.memberId, !!c)}
                              aria-label={`Select ${m.name}`}
                              className="shrink-0"
                            />
                          </div>
                        ) : (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="pt-0.5"
                            title={
                              m.isLeft
                                ? "Already left mess"
                                : "Only expired members can be selected"
                            }
                          >
                            <Checkbox
                              disabled
                              aria-label="Member cannot be selected"
                              className="shrink-0 opacity-25 cursor-not-allowed"
                            />
                          </div>
                        )}
                        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent text-sm font-bold text-accent-foreground overflow-hidden">
                          {m.photoUrl ? (
                            <img
                              src={m.photoUrl}
                              alt={m.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            (m.name || "U")
                              .split(" ")
                              .map((n) => n[0])
                              .slice(0, 2)
                              .join("")
                          )}
                        </div>
                        <div>
                          <button
                            type="button"
                            className="font-semibold leading-tight text-left hover:underline"
                            onClick={(event) => {
                              event.stopPropagation();
                              setViewingMember(m);
                            }}
                          >
                            {m.name}
                          </button>
                          <div className="text-xs text-muted-foreground">
                            {m.memberId}
                            {m.mobile && (
                              <>
                                {" · "}
                                <a
                                  href={`tel:${m.mobile}`}
                                  onClick={(event) => event.stopPropagation()}
                                  className="hover:underline hover:text-primary transition-colors inline-flex items-center"
                                >
                                  📞 {m.mobile}
                                </a>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        {m.isLeft ? (
                          <StatusBadge tone="neutral">Left Mess</StatusBadge>
                        ) : (
                          <>
                            {!m.isActive && <StatusBadge tone="warning">Pending</StatusBadge>}
                            {m.isActive && !m.subscription.isPaid && (
                              <div className="text-right">
                                <StatusBadge
                                  tone={m.subscription.amountPaid > 0 ? "warning" : "error"}
                                >
                                  {m.subscription.amountPaid > 0 ? "Partial" : "Unpaid"}
                                </StatusBadge>
                                {m.subscription.dueAmount > 0 && (
                                  <div className="mt-1 text-[10px] font-medium text-destructive">
                                    Due: ₹{m.subscription.dueAmount}
                                  </div>
                                )}
                              </div>
                            )}
                            {m.isActive && expired && (
                              <StatusBadge tone="error">Expired</StatusBadge>
                            )}
                            {m.isActive && startsInFuture && (
                              <StatusBadge tone="info">Starts Soon</StatusBadge>
                            )}
                            {m.isActive && m.subscription.isPaid && !expired && !startsInFuture && (
                              <StatusBadge tone="success">Active</StatusBadge>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between mt-1">
                      <div
                        className={cn(
                          "text-xs font-medium",
                          m.isLeft && "text-muted-foreground",
                          !m.isLeft && expired && "text-destructive",
                          !m.isLeft && !expired && !startsInFuture && left <= 3 && "text-warning",
                          !m.isLeft &&
                            !expired &&
                            !startsInFuture &&
                            left > 3 &&
                            "text-muted-foreground",
                          !m.isLeft && startsInFuture && "text-[var(--admin-info)]",
                        )}
                      >
                        {m.isLeft
                          ? m.leftAt
                            ? `Left on ${formatDate(m.leftAt)}`
                            : "Left Mess"
                          : m.subscription.endDate || m.createdAt
                            ? expired
                              ? `Expired ${-left}d ago`
                              : startsInFuture
                                ? `Starts in ${startsIn}d`
                                : `${left}d remaining`
                            : "No active plan"}
                      </div>
                      {memberActions(m, expired, canRenew)}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* Desktop Table View */
            <Table
              regionLabel="Members table"
              containerClassName="overflow-x-auto"
              className="w-full text-sm"
            >
              <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="w-10 px-4 py-3 text-left">
                    <div
                      title={
                        expiredMembersOnPage.length === 0
                          ? "No expired members to select on this page"
                          : "Select all expired members on page"
                      }
                    >
                      <Checkbox
                        checked={
                          expiredMembersOnPage.length > 0 &&
                          expiredMembersOnPage.every((m) => selectedIds.has(m.memberId))
                        }
                        onCheckedChange={(checked) => toggleAllExpired(!!checked)}
                        disabled={expiredMembersOnPage.length === 0}
                        aria-label="Select expired members on this page"
                      />
                    </div>
                  </th>
                  <th
                    scope="col"
                    aria-sort={
                      sortBy === "member_id"
                        ? sortOrder === "asc"
                          ? "ascending"
                          : "descending"
                        : undefined
                    }
                    className="px-4 py-3 text-left"
                  >
                    Member {sortBy === "member_id" && <SortDirection order={sortOrder} />}
                  </th>
                  <th className="px-4 py-3 text-left">Plan</th>
                  <th className="px-4 py-3 text-left">Meals</th>
                  <th className="px-4 py-3 text-left">Start</th>
                  <th
                    scope="col"
                    aria-sort={
                      sortBy === "expiry_date"
                        ? sortOrder === "asc"
                          ? "ascending"
                          : "descending"
                        : undefined
                    }
                    className="px-4 py-3 text-left"
                  >
                    Expiry {sortBy === "expiry_date" && <SortDirection order={sortOrder} />}
                  </th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {members.map((m) => {
                  const left = daysRemaining(m.subscription.endDate);
                  const expired = left < 0;
                  const canRenew = expired || left <= 2;
                  const startsIn = m.subscription.startDate
                    ? daysRemaining(m.subscription.startDate)
                    : 0;
                  const startsInFuture = startsIn > 0;
                  const planDietType = plans.find(
                    (p) => p.planId === m.subscription.planId,
                  )?.dietType;
                  return (
                    <tr
                      key={m.memberId}
                      className={cn(
                        "border-t hover:bg-muted/30 transition-colors cursor-pointer",
                        selectedIds.has(m.memberId) && "bg-amber-500/5 hover:bg-amber-500/10",
                      )}
                      onClick={() => setViewingMember(m)}
                    >
                      <td className="w-10 px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        {expired && !m.isLeft ? (
                          <Checkbox
                            checked={selectedIds.has(m.memberId)}
                            onCheckedChange={(checked) => toggleOne(m.memberId, !!checked)}
                            aria-label={`Select ${m.name}`}
                          />
                        ) : (
                          <div
                            title={
                              m.isLeft
                                ? "Member has already left mess"
                                : "Only expired members can be selected"
                            }
                          >
                            <Checkbox
                              disabled
                              className="opacity-25 cursor-not-allowed"
                              aria-label="Cannot select active or already left member"
                            />
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="grid h-8 w-8 place-items-center rounded-full bg-accent text-[11px] font-bold text-accent-foreground overflow-hidden">
                            {m.photoUrl ? (
                              <img
                                src={m.photoUrl}
                                alt={m.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              (m.name || "U")
                                .split(" ")
                                .map((n) => n[0])
                                .slice(0, 2)
                                .join("")
                            )}
                          </div>
                          <div>
                            <button
                              type="button"
                              className="font-medium leading-tight text-left hover:underline"
                              onClick={(event) => {
                                event.stopPropagation();
                                setViewingMember(m);
                              }}
                            >
                              {m.name}
                            </button>
                            <div className="text-xs text-muted-foreground">
                              {m.memberId}
                              {m.mobile && (
                                <>
                                  {" · "}
                                  <a
                                    href={`tel:${m.mobile}`}
                                    onClick={(event) => event.stopPropagation()}
                                    className="hover:underline hover:text-primary transition-colors inline-flex items-center"
                                  >
                                    📞 {m.mobile}
                                  </a>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <PlanBadge
                          planId={m.subscription.planId}
                          label={m.subscription.planLabel}
                          dietType={planDietType}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <PlanIcons plan={m.subscription} />
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {formatDate(m.subscription.startDate || m.createdAt)}
                      </td>
                      <td
                        className={cn(
                          "px-4 py-3 text-xs",
                          m.isLeft && "text-muted-foreground",
                          !m.isLeft && expired && "text-destructive font-semibold",
                          !m.isLeft &&
                            !startsInFuture &&
                            left <= 3 &&
                            (m.subscription.endDate || m.createdAt) &&
                            "text-warning font-semibold",
                          !m.isLeft && startsInFuture && "text-[var(--admin-info)] font-semibold",
                        )}
                      >
                        {m.isLeft ? (
                          <div>
                            <div className="font-medium text-foreground">
                              {m.leftAt ? formatDate(m.leftAt) : "Left Mess"}
                            </div>
                            <div
                              className="text-[10px] text-muted-foreground truncate max-w-[120px]"
                              title={m.leftReason || undefined}
                            >
                              {m.leftReason || "Discontinued"}
                            </div>
                          </div>
                        ) : (
                          <>
                            {formatDate(m.subscription.endDate || addDaysISO(m.createdAt, 30))}
                            {(m.subscription.endDate || m.createdAt) && (
                              <div className="text-[10px] text-muted-foreground">
                                {expired
                                  ? `${-left}d ago`
                                  : startsInFuture
                                    ? `Starts in ${startsIn}d`
                                    : `${left}d left`}
                              </div>
                            )}
                          </>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col items-start gap-1">
                          {m.isLeft ? (
                            <StatusBadge tone="neutral">Left Mess</StatusBadge>
                          ) : (
                            <>
                              {!m.isActive && <StatusBadge tone="warning">Pending</StatusBadge>}
                              {m.isActive && !m.subscription.isPaid && (
                                <div>
                                  <StatusBadge
                                    tone={m.subscription.amountPaid > 0 ? "warning" : "error"}
                                  >
                                    {m.subscription.amountPaid > 0 ? "Partial" : "Unpaid"}
                                  </StatusBadge>
                                  {m.subscription.dueAmount > 0 && (
                                    <div className="mt-1 text-[10px] font-medium text-destructive">
                                      Due: ₹{m.subscription.dueAmount}
                                    </div>
                                  )}
                                </div>
                              )}
                              {m.isActive && expired && (
                                <StatusBadge tone="error">Expired</StatusBadge>
                              )}
                              {m.isActive && startsInFuture && (
                                <StatusBadge tone="info">Starts Soon</StatusBadge>
                              )}
                              {m.isActive &&
                                m.subscription.isPaid &&
                                !expired &&
                                !startsInFuture && <StatusBadge tone="success">Active</StatusBadge>}
                            </>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">{memberActions(m, expired, canRenew)}</td>
                    </tr>
                  );
                })}
                {members.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-sm text-muted-foreground">
                      <EmptyRecords>No members found</EmptyRecords>
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>
          )}
        </Card>
      </ModuleRead>
      <RecordPagination
        noun="members"
        page={page}
        pageSize={50}
        total={total}
        onPageChange={setPage}
      />

      <AddMemberDialog
        open={adding}
        onOpenChange={setAdding}
        plans={plans}
        onCreated={invalidate}
      />
      {editing && (
        <EditMemberDialog
          member={editing}
          plans={plans}
          onClose={() => setEditing(null)}
          onSaved={invalidate}
        />
      )}
      {renewing && (
        <Suspense fallback={null}>
          <RenewMemberDialog
            member={renewing}
            plans={plans}
            onClose={() => setRenewing(null)}
            onSaved={invalidate}
          />
        </Suspense>
      )}
      {paying && (
        <Suspense fallback={null}>
          <RecordPaymentDialog
            member={paying}
            onClose={() => setPaying(null)}
            onSaved={invalidate}
          />
        </Suspense>
      )}
      <ConfirmDialog
        isOpen={deletingMember !== null}
        onClose={() => setDeletingMember(null)}
        onConfirm={() => {
          if (deletingMember) {
            deleteM.mutate(deletingMember.memberId);
            setDeletingMember(null);
          }
        }}
        title="Delete Member?"
        description={`Are you sure you want to delete ${deletingMember?.name}? This action cannot be undone and will permanently remove their records.`}
        confirmText="Delete"
        isPending={deleteM.isPending}
      />

      {/* Discontinue / Left Mess Dialog */}
      <Dialog
        open={leavingMember !== null}
        onOpenChange={(open) => !open && setLeavingMember(null)}
      >
        <AdminDialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-warning">
              <UserX className="h-5 w-5" />
              Mark Member as Left Mess
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Confirm marking this student as discontinued from the mess.
            </DialogDescription>
          </DialogHeader>
          {leavingMember && (
            <div className="space-y-4 py-2">
              <p className="text-sm text-muted-foreground">
                Are you sure you want to mark{" "}
                <span className="font-semibold text-foreground">{leavingMember.name}</span> (
                {leavingMember.memberId}) as having left the mess?
              </p>

              <div className="rounded-xl bg-muted/50 p-3 text-xs text-muted-foreground space-y-1">
                <p className="font-medium text-foreground">What this does:</p>
                <ul className="list-disc pl-4 space-y-0.5">
                  <li>Removes student from daily active and expired renewal lists.</li>
                  <li>Keeps their complete profile, attendance, and payment history safe.</li>
                  <li>Allows 1-click reactivation anytime if the student rejoins.</li>
                </ul>
              </div>

              {(leavingMember.subscription.dueAmount > 0 || !leavingMember.subscription.isPaid) && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs flex items-start gap-2 text-amber-700 dark:text-amber-300">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold">Notice: Pending Dues</span>
                    <p className="mt-0.5">
                      This member has pending dues of ₹
                      {leavingMember.subscription.dueAmount ||
                        Math.max(
                          0,
                          (leavingMember.subscription.pricePerMonth || 0) -
                            (leavingMember.subscription.amountPaid || 0),
                        )}
                      .
                    </p>
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="leave-reason" className="text-xs font-semibold">
                  Reason for Leaving (Optional)
                </Label>
                <Input
                  id="leave-reason"
                  placeholder="e.g. Semester ended, graduated, relocated..."
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                />
              </div>
            </div>
          )}
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setLeavingMember(null)}>
              Cancel
            </Button>
            <Button
              className="bg-warning hover:bg-warning/90 text-warning-foreground"
              onClick={() => {
                if (leavingMember) {
                  markLeftM.mutate({ id: leavingMember.memberId, reason: leaveReason });
                }
              }}
              disabled={markLeftM.isPending}
            >
              {markLeftM.isPending ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <UserX className="mr-1.5 h-4 w-4" />
              )}
              Confirm Left Mess
            </Button>
          </DialogFooter>
        </AdminDialogContent>
      </Dialog>

      {/* Bulk Discontinue / Left Mess Dialog */}
      <Dialog open={bulkLeavingOpen} onOpenChange={(open) => !open && setBulkLeavingOpen(false)}>
        <AdminDialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-warning">
              <UserX className="h-5 w-5" />
              Mark {selectedIds.size} Expired Member{selectedIds.size > 1 ? "s" : ""} as Left Mess
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Discontinue multiple expired members at once.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              Are you sure you want to mark{" "}
              <span className="font-semibold text-foreground">
                {selectedIds.size} expired member{selectedIds.size > 1 ? "s" : ""}
              </span>{" "}
              as having left the mess?
            </p>

            <div className="rounded-xl bg-muted/50 p-3 text-xs text-muted-foreground space-y-1">
              <p className="font-medium text-foreground">What this does:</p>
              <ul className="list-disc pl-4 space-y-0.5">
                <li>Removes selected students from daily active and expired renewal lists.</li>
                <li>
                  All historical attendance, transactions, and records remain completely safe.
                </li>
                <li>You can reactivate any profile individually if a student returns.</li>
              </ul>
            </div>

            {selectedWithDuesCount > 0 && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs flex items-start gap-2 text-amber-700 dark:text-amber-300">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold">Notice: Pending Dues</span>
                  <p className="mt-0.5">
                    {selectedWithDuesCount} members on this page have pending dues (Total: ₹
                    {totalSelectedDue}). These records will remain saved.
                  </p>
                </div>
              </div>
            )}

            {selectedIds.size > selectedMemberList.length && (
              <p className="text-sm text-warning">
                This action also includes {selectedIds.size - selectedMemberList.length} selected
                outside this page. Their balances are excluded from this page’s dues summary.
              </p>
            )}
            {/* List preview of selected students */}
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Selected members ({selectedIds.size})</Label>
              <div
                role="region"
                aria-label="Selected members"
                tabIndex={0}
                className="max-h-28 overflow-y-auto rounded-lg border bg-muted/20 p-2 flex flex-wrap gap-1.5 text-xs"
              >
                {Array.from(selectedIds).map((id) => (
                  <Badge key={id} variant="secondary" className="text-[11px] font-normal py-0.5">
                    {selectedMemberList.find((member) => member.memberId === id)?.name ??
                      "Other page"}{" "}
                    ({id})
                  </Badge>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="bulk-leave-reason" className="text-xs font-semibold">
                Reason for Leaving (Optional)
              </Label>
              <Input
                id="bulk-leave-reason"
                placeholder="e.g. End of semester, graduation, batch completed..."
                value={bulkLeaveReason}
                onChange={(e) => setBulkLeaveReason(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setBulkLeavingOpen(false)}>
              Cancel
            </Button>
            <Button
              className="bg-warning hover:bg-warning/90 text-warning-foreground"
              onClick={() => {
                bulkMarkLeftM.mutate({
                  ids: Array.from(selectedIds),
                  reason: bulkLeaveReason,
                });
              }}
              disabled={bulkMarkLeftM.isPending}
            >
              {bulkMarkLeftM.isPending ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <UserX className="mr-1.5 h-4 w-4" />
              )}
              Confirm ({selectedIds.size}) Left Mess
            </Button>
          </DialogFooter>
        </AdminDialogContent>
      </Dialog>

      <ConfirmDialog
        isOpen={reactivatingMember !== null}
        onClose={() => setReactivatingMember(null)}
        onConfirm={() => {
          if (reactivatingMember) {
            reactivateM.mutate(reactivatingMember.memberId);
          }
        }}
        title="Reactivate Member?"
        description={`Reactivate ${reactivatingMember?.name}? They will be restored to your active members list so you can renew or update their meal plan.`}
        confirmText="Reactivate"
        isPending={reactivateM.isPending}
      />

      <Suspense fallback={null}>
        <ViewMemberDialog
          member={viewingMember}
          onClose={() => setViewingMember(null)}
          plans={plans}
        />
      </Suspense>
    </ModulePage>
  );
}

function AddMemberDialog({
  open,
  onOpenChange,
  plans,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  plans: Plan[];
  onCreated: () => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [college, setCollege] = useState("");
  const [dob, setDob] = useState("");
  const [password, setPassword] = useState("");
  const [planId, setPlanId] = useState(plans[0]?.planId ?? "");
  const [meals, setMeals] = useState<Meal[]>(plans[0]?.meals ?? ["Breakfast", "Lunch", "Dinner"]);
  const [startDate, setStartDate] = useState(todayISO());
  const [amountPaid, setAmountPaid] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [step, setStep] = useState(1);
  const [attemptedNext, setAttemptedNext] = useState(false);

  React.useEffect(() => {
    if (open) {
      setStep(1);
      setAttemptedNext(false);
      setName("");
      setEmail("");
      setMobile("");
      setCollege("");
      setDob("");
      setAmountPaid("");
      setPaymentMethod("Cash");
      setStartDate(todayISO());
      setPassword("");
    }
  }, [open]);

  const passwordError = accountPasswordError(password);
  const selectedPlan = plans.find((x) => x.planId === planId);
  const price = selectedPlan?.pricePerMonth ?? 0;
  const amountPaidNum = parseInt(amountPaid) || 0;
  const dueAmount = Math.max(0, price - amountPaidNum);

  const calculatedEndDate = useMemo(() => {
    const startStr = startDate || todayISO();
    if (!startStr) return "";
    const start = new Date(startStr);
    if (isNaN(start.getTime())) return "";
    const duration = selectedPlan?.durationMonths ?? 1;
    const end = new Date(start.getTime() + (duration * 30 - 1) * 24 * 60 * 60 * 1000);
    return end.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  }, [startDate, selectedPlan]);

  const onPlanChange = (id: string) => {
    setPlanId(id);
    const p = plans.find((x) => x.planId === id);
    if (p) setMeals(p.meals);
  };

  const createM = useMutation({
    mutationFn: () =>
      membersApi.create({
        name,
        email,
        password,
        mobile: mobile || undefined,
        college,
        dob,
        planId,
        meals,
        startDate: startDate || todayISO(),
        amountPaid: amountPaidNum,
        paymentMethod,
      }),
    onSuccess: (m) => {
      toast.success(`${m.name} added (${m.memberId})`);
      onCreated();
      onOpenChange(false);
    },
    onError: (e) => toast.error(e?.message ?? "Failed"),
  });

  const handleNext = () => {
    setAttemptedNext(true);
    if (step === 1 && (!name.trim() || !email.trim() || !college.trim() || !dob.trim())) {
      document
        .getElementById(
          !name.trim()
            ? "add-name"
            : !email.trim()
              ? "add-email"
              : !college.trim()
                ? "add-college"
                : "add-dob",
        )
        ?.focus();

      return;
    }
    if (step === 1 && mobile && mobile.length !== 10) {
      document.getElementById("members-mobile")?.focus();
      return;
    }
    if (step === 1 && passwordError) {
      document.getElementById("members-initial-password")?.focus();
      return;
    }
    if (step === 2 && !planId) {
      document.getElementById("add-plan")?.focus();
      return;
    }
    setAttemptedNext(false);
    setStep((s) => Math.min(3, s + 1));
  };

  const handleBack = () => {
    setStep((s) => Math.max(1, s - 1));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <AdminDialogContent className="max-w-md w-[95vw] rounded-2xl">
        <DialogHeader>
          <DialogTitle>Add new member</DialogTitle>
          <DialogDescription
            aria-live="polite"
            className="text-xs font-normal text-muted-foreground mt-1"
          >
            Step {step} of 3:{" "}
            {step === 1
              ? "Personal Details"
              : step === 2
                ? "Subscription Plan"
                : "Payment & Checkout"}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {step === 1 && (
            <div className="space-y-3 animate-in fade-in slide-in-from-left-4 duration-300">
              <TextField
                label="Full name"
                id="add-name"
                error={attemptedNext && !name.trim() ? "Enter a full name." : undefined}
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. John Doe"
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <TextField
                  label="Email"
                  id="add-email"
                  error={attemptedNext && !email.trim() ? "Enter an email address." : undefined}
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email Address"
                />
                <TextField
                  label="Mobile"
                  id="members-mobile"
                  error={
                    attemptedNext && mobile.length > 0 && mobile.length !== 10
                      ? "Enter a 10-digit mobile number."
                      : undefined
                  }
                  type="tel"
                  placeholder="e.g. 9876543210"
                  maxLength={10}
                  pattern="[0-9]{10}"
                  value={mobile}
                  onChange={(e) => {
                    const cleaned = e.target.value.replace(/\D/g, "").slice(0, 10);
                    setMobile(cleaned);
                  }}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <TextField
                  label="College"
                  id="add-college"
                  error={attemptedNext && !college.trim() ? "Enter a college." : undefined}
                  required
                  value={college}
                  onChange={(e) => setCollege(e.target.value)}
                  placeholder="College Name"
                />
                <TextField
                  label="Date of Birth"
                  id="add-dob"
                  error={attemptedNext && !dob.trim() ? "Choose a date of birth." : undefined}
                  required
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                />
              </div>
              <div>
                <TextField
                  label="Initial password"
                  id="members-initial-password"
                  required
                  type="password"
                  autoComplete="new-password"
                  aria-describedby={
                    attemptedNext && passwordError ? undefined : "initial-password-hint"
                  }
                  error={attemptedNext ? passwordError : undefined}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                {!(attemptedNext && passwordError) && (
                  <p className="mt-1 text-xs text-muted-foreground" id="initial-password-hint">
                    {passwordHint}
                  </p>
                )}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3 animate-in fade-in slide-in-from-right-4 duration-300">
              <div>
                <Label htmlFor="add-plan">
                  Plan <span className="text-destructive">*</span>
                </Label>
                <Select value={planId} onValueChange={onPlanChange}>
                  <SelectTrigger
                    id="add-plan"
                    aria-required="true"
                    aria-invalid={(attemptedNext && !planId) || undefined}
                    aria-describedby={attemptedNext && !planId ? "add-plan-error" : undefined}
                  >
                    <SelectValue placeholder="Choose a plan" />
                  </SelectTrigger>
                  <SelectContent>
                    {plans.map((p) => (
                      <SelectItem key={p.planId} value={p.planId}>
                        <div className="flex items-center gap-2">
                          <span>{p.label}</span>
                          <span
                            className={`text-[9px] uppercase font-bold px-1.5 py-0.5 rounded-sm border ${
                              p.dietType === "Non-Veg"
                                ? "text-destructive bg-destructive/10 border-destructive/20"
                                : p.dietType === "Both"
                                  ? "text-muted-foreground bg-muted border-border/50"
                                  : "text-success bg-success/10 border-success/20"
                            }`}
                          >
                            {p.dietType || "Veg"}
                          </span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {attemptedNext && !planId && (
                  <p id="add-plan-error" className="text-xs text-destructive">
                    Choose a plan.
                  </p>
                )}
              </div>
              <div>
                <Label>Meals included</Label>
                <div className="mt-2 flex gap-4">
                  {MEALS.map((m) => (
                    <label key={m} className="flex items-center gap-2 text-sm cursor-pointer">
                      <Checkbox
                        checked={meals.includes(m)}
                        onCheckedChange={(v) =>
                          setMeals(v ? [...meals, m] : meals.filter((x) => x !== m))
                        }
                      />
                      {m}
                    </label>
                  ))}
                </div>
              </div>
              <div>
                <Label htmlFor="members-start-date">Start date</Label>
                <Input
                  id="members-start-date"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
                <div className="text-[11px] font-medium bg-muted/50 p-2 rounded-md mt-2 flex justify-between">
                  <span className="text-muted-foreground">Calculated Expiry:</span>
                  <span className="text-foreground">{calculatedEndDate || "Not calculated"}</span>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3 animate-in fade-in slide-in-from-right-4 duration-300">
              <div className="bg-primary/5 border border-primary/10 rounded-lg p-3 flex justify-between items-center">
                <span className="text-sm font-medium text-muted-foreground">Total Plan Price</span>
                <span className="font-bold text-lg text-primary">₹{price}</span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 mt-4">
                <div>
                  <Label htmlFor="members-amount-paid-today">Amount Paid Today</Label>
                  <Input
                    id="members-amount-paid-today"
                    type="number"
                    placeholder={`₹${price}`}
                    value={amountPaid}
                    onChange={(e) => setAmountPaid(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="members-payment-method">Payment Method</Label>
                  <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                    <SelectTrigger id="members-payment-method">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PAYMENT_METHODS.map((m) => (
                        <SelectItem key={m} value={m}>
                          {m}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {dueAmount > 0 && (
                <div className="mt-2 text-sm font-semibold text-destructive flex justify-between bg-destructive/10 p-2 rounded-md">
                  <span>Pending Balance:</span>
                  <span>₹{dueAmount}</span>
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="flex sm:justify-between items-center mt-2 pt-2 border-t">
          <div className="flex gap-2 w-full">
            {step > 1 ? (
              <Button variant="outline" onClick={handleBack} className="w-24">
                Back
              </Button>
            ) : (
              <Button variant="ghost" onClick={() => onOpenChange(false)} className="w-24">
                Cancel
              </Button>
            )}
            <div className="flex-1"></div>
            {step < 3 ? (
              <Button onClick={handleNext} className="w-24">
                Next
              </Button>
            ) : (
              <Button
                onClick={() => createM.mutate()}
                disabled={createM.isPending || !name || !email || !planId}
                className="w-32 bg-primary text-primary-foreground"
              >
                {createM.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Create Member
              </Button>
            )}
          </div>
        </DialogFooter>
      </AdminDialogContent>
    </Dialog>
  );
}

function EditMemberDialog({
  member,
  plans,
  onClose,
  onSaved,
}: {
  member: Member;
  plans: Plan[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(member.name);
  const [email, setEmail] = useState(member.email);
  const [mobile, setMobile] = useState(member.mobile ?? "");
  const [college, setCollege] = useState(member.college ?? "Unknown");
  const [dob, setDob] = useState(member.dob ?? "2000-01-01");
  const [planId, setPlanId] = useState(member.subscription.planId);
  const [meals, setMeals] = useState<Meal[]>(member.subscription.meals);
  const [startDate, setStartDate] = useState(
    member.subscription.startDate ? member.subscription.startDate.split("T")[0] : "",
  );

  const historyQ = useQuery({
    queryKey: ["member-history", member.memberId],
    queryFn: () => membersApi.getHistory(member.memberId),
  });

  const [showOtpDialog, setShowOtpDialog] = useState(false);
  const [otp, setOtp] = useState("");

  const requestOtpM = useMutation({
    mutationFn: (newEmail: string) => authApi.requestEmailOTP(newEmail, member.memberId, name),
    onSuccess: () => {
      setShowOtpDialog(true);
      toast.success(`Verification code sent to ${email}`);
    },
    onError: (e) => toast.error(e?.message ?? "Failed to request code"),
  });

  const saveM = useMutation({
    mutationFn: async () => {
      const emailChanged = email.trim().toLowerCase() !== member.email.trim().toLowerCase();
      await membersApi.update(member.memberId, {
        name,
        email,
        mobile: mobile || undefined,
        college,
        dob,
        otp: emailChanged ? otp : undefined,
      });
      try {
        await membersApi.changePlan(member.memberId, { planId, meals, startDate });
      } catch {
        onSaved();
        throw new Error("Profile saved. Reopen the member to check the plan before retrying.");
      }
    },
    onSuccess: () => {
      toast.success("Member updated");
      onSaved();
      onClose();
    },
    onError: (e) => {
      if (e && "requiresOtp" in e && e.requiresOtp) {
        requestOtpM.mutate(email);
      } else {
        toast.error(e?.message ?? "Failed");
      }
    },
  });

  const handleSave = () => {
    const emailChanged = email.trim().toLowerCase() !== member.email.trim().toLowerCase();
    if (emailChanged && !otp) {
      requestOtpM.mutate(email);
    } else {
      saveM.mutate();
    }
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <AdminDialogContent aria-describedby={undefined} className="max-w-md w-[95vw] rounded-2xl">
        <DialogHeader>
          <DialogTitle>Edit {member.name}</DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="profile" className="w-full">
          <TabsList className="grid w-full grid-cols-2 mb-4">
            <TabsTrigger value="profile">Profile</TabsTrigger>
            <TabsTrigger value="history">History & Analytics</TabsTrigger>
          </TabsList>

          <TabsContent value="profile" className="space-y-3 mt-0">
            <div>
              <Label htmlFor="members-name">Name</Label>
              <Input id="members-name" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="members-email">Email</Label>
                <Input
                  id="members-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="members-mobile-2">Mobile</Label>
                <Input
                  id="members-mobile-2"
                  type="tel"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                />
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="members-college-roll-no">College / Roll No</Label>
                <Input
                  id="members-college-roll-no"
                  value={college}
                  onChange={(e) => setCollege(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="members-date-of-birth">Date of Birth</Label>
                <Input
                  id="members-date-of-birth"
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                />
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="members-plan">Plan</Label>
                <Select
                  value={planId}
                  onValueChange={(v) => {
                    setPlanId(v);
                    const p = plans.find((x) => x.planId === v);
                    if (p) setMeals(p.meals);
                  }}
                >
                  <SelectTrigger id="members-plan">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {plans.map((p) => (
                      <SelectItem key={p.planId} value={p.planId}>
                        <div className="flex items-center gap-2">
                          <span>{p.label}</span>
                          <span
                            className={`text-[9px] uppercase font-bold px-1.5 py-0.5 rounded-sm border ${
                              p.dietType === "Non-Veg"
                                ? "text-destructive bg-destructive/10 border-destructive/20"
                                : p.dietType === "Both"
                                  ? "text-muted-foreground bg-muted border-border/50"
                                  : "text-success bg-success/10 border-success/20"
                            }`}
                          >
                            {p.dietType || "Veg"}
                          </span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="members-start-date-2">Start Date</Label>
                <Input
                  id="members-start-date-2"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
            </div>
            <div className="flex gap-3">
              {MEALS.map((m) => (
                <label key={m} className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={meals.includes(m)}
                    onCheckedChange={(v) =>
                      setMeals(v ? [...meals, m] : meals.filter((x) => x !== m))
                    }
                  />
                  {m}
                </label>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="history" className="mt-0">
            {historyQ.isLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : historyQ.isError ? (
              <div className="text-center py-8 text-destructive text-sm">
                Could not load member history.{" "}
                <button type="button" className="underline" onClick={() => void historyQ.refetch()}>
                  Retry
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Analytics Summary */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="bg-muted/30 rounded-lg p-3 text-center border border-border/50">
                    <div className="text-xs text-muted-foreground uppercase tracking-wider font-bold mb-1">
                      Total Days
                    </div>
                    <div className="text-lg font-display font-bold text-primary">
                      {historyQ.data?.reduce((acc, row) => {
                        const start = new Date(row.start_date);
                        const end = new Date(row.end_date);
                        const days = Math.round(
                          (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24),
                        );
                        return acc + Math.max(0, days);
                      }, 0)}
                    </div>
                  </div>
                  <div className="bg-muted/30 rounded-lg p-3 text-center border border-border/50">
                    <div className="text-xs text-muted-foreground uppercase tracking-wider font-bold mb-1">
                      Renewals
                    </div>
                    <div className="text-lg font-display font-bold text-primary">
                      {historyQ.data?.length || 0}
                    </div>
                  </div>
                  <div className="bg-muted/30 rounded-lg p-3 text-center border border-border/50">
                    <div className="text-xs text-muted-foreground uppercase tracking-wider font-bold mb-1">
                      LTV
                    </div>
                    <div className="text-lg font-display font-bold text-emerald-600 dark:text-emerald-400">
                      ₹{historyQ.data?.reduce((acc, row) => acc + (row.amount_paid || 0), 0)}
                    </div>
                  </div>
                </div>

                {/* Timeline */}
                <ScrollArea className="h-[280px] pr-3 rounded-md">
                  <div className="space-y-3">
                    {historyQ.data?.length === 0 ? (
                      <div className="text-center text-sm text-muted-foreground py-4">
                        No subscription history found.
                      </div>
                    ) : (
                      historyQ.data?.map((sub) => (
                        <div
                          key={sub.id}
                          className="relative pl-6 pb-4 border-l border-border/40 last:border-l-0 last:pb-0"
                        >
                          {/* Timeline dot */}
                          <div className="absolute left-[-5px] top-[2px] w-2.5 h-2.5 rounded-full bg-primary ring-4 ring-background" />

                          <div className="bg-muted/10 border border-border/40 rounded-xl p-3 hover:bg-muted/20 transition-colors">
                            <div className="flex justify-between items-start mb-1">
                              <div className="font-bold text-sm text-foreground">
                                {sub.plan_label || "Custom Plan"}
                              </div>
                              <Badge
                                variant={
                                  sub.status === "active"
                                    ? "default"
                                    : sub.status === "expired"
                                      ? "destructive"
                                      : "secondary"
                                }
                                className="text-[9px] uppercase"
                              >
                                {sub.status}
                              </Badge>
                            </div>
                            <div className="text-xs text-muted-foreground mb-2 flex items-center gap-1.5">
                              <span>{formatDate(sub.start_date)}</span>
                              <span>→</span>
                              <span>{formatDate(sub.end_date)}</span>
                            </div>
                            <div className="flex items-center justify-between mt-2 pt-2 border-t border-border/40">
                              <div className="flex gap-1 text-[10px] text-muted-foreground font-semibold">
                                {sub.meals?.join(", ")}
                              </div>
                              <div className="text-xs font-bold text-foreground">
                                ₹{sub.amount_paid}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </ScrollArea>
              </div>
            )}
          </TabsContent>
        </Tabs>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saveM.isPending || requestOtpM.isPending}>
            {(saveM.isPending || requestOtpM.isPending) && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            Save
          </Button>
        </DialogFooter>
      </AdminDialogContent>

      {/* OTP Verification Modal */}
      <Dialog open={showOtpDialog} onOpenChange={setShowOtpDialog}>
        <AdminDialogContent className="sm:max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle>Verify Email Change</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4 text-center">
            <DialogDescription className="text-sm text-muted-foreground">
              A 6-digit verification code was sent to{" "}
              <span className="font-bold text-foreground">{email}</span>. Please enter it below to
              confirm this change.
            </DialogDescription>
            <div className="flex justify-center">
              <Input
                type="text"
                aria-label="Email verification code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                placeholder="------"
                className="w-32 text-center tracking-[0.5em] font-mono text-xl h-12"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowOtpDialog(false)} className="w-full">
              Cancel
            </Button>
            <Button
              onClick={() => saveM.mutate()}
              disabled={otp.length !== 6 || saveM.isPending}
              className="w-full"
            >
              {saveM.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Verify & Save"}
            </Button>
          </DialogFooter>
        </AdminDialogContent>
      </Dialog>
    </Dialog>
  );
}
