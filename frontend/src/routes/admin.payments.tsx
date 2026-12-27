import { RecordSearch, EmptyRecords } from "@/components/admin/RecordControls";
import type { Payment } from "@/lib/messmate/types";
import { ModulePage, ModuleRead } from "@/components/admin/ModulePage";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { paymentsApi } from "@/lib/messmate/api";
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
import { IndianRupee, Trash2, Calendar, User, CreditCard, Loader2 } from "lucide-react";
import { formatINR, formatTimestamp } from "@/lib/messmate/dateHelpers";
import { toast } from "sonner";
import { useState } from "react";
import { ConfirmDialog } from "@/components/messmate/ConfirmDialog";

export const Route = createFileRoute("/admin/payments")({
  head: () => ({ meta: [{ title: "Payments - Mom's Kitchen Admin" }] }),
  component: PaymentsPage,
});

function PaymentsPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [deletingPayment, setDeletingPayment] = useState<Payment | null>(null);
  const paymentsQ = useQuery({
    queryKey: ["payments"],
    queryFn: () => paymentsApi.list({ limit: 200 }),
  });

  const deletePaymentM = useMutation({
    mutationFn: (id: string) => paymentsApi.remove(id),
    onSuccess: () => {
      setDeletingPayment(null);
      toast.success("Payment record deleted");
      qc.invalidateQueries({ queryKey: ["payments"] });
    },
    onError: (e) => toast.error(e?.message ?? "Failed"),
  });

  const payments = paymentsQ.data ?? [];
  const filtered = payments.filter(
    (p) =>
      (p.memberName?.toLowerCase() ?? "").includes(search.toLowerCase()) ||
      (p.memberId?.toLowerCase() ?? "").includes(search.toLowerCase()),
  );

  return (
    <ModulePage
      title="Payments"
      description="Search the latest 200 payment records by member name or ID."
    >
      <div className="flex items-center gap-3">
        <RecordSearch
          label="Search member name or ID"
          placeholder="Search name or ID…"
          className="relative flex-1 max-w-lg"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {paymentsQ.isFetching && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
      </div>

      <ModuleRead query={paymentsQ} label="Payment records">
        <Card className="overflow-hidden">
          <Table regionLabel="Payment records" containerClassName="hidden md:block">
            <TableHeader>
              <TableRow>
                <TableHead>Date & Time</TableHead>
                <TableHead>Member</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Type</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead className="w-16">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-32 text-center text-muted-foreground">
                    <EmptyRecords>
                      {search ? "No payments match this search." : "No payment records yet."}
                    </EmptyRecords>
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="whitespace-nowrap font-medium">
                      <div className="flex items-center gap-2">
                        <Calendar className="h-3 w-3 text-muted-foreground" />
                        {p.createdAt ? formatTimestamp(p.createdAt) : "---"}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-semibold">{p.memberName || "Unknown"}</span>
                        <span className="text-[10px] text-muted-foreground">
                          {p.memberId || "N/A"}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-normal">
                        {p.planLabel}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <CreditCard className="h-3 w-3 text-muted-foreground" />
                        {p.method}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="secondary"
                        className={`capitalize ${
                          p.type === "initial"
                            ? "bg-primary/10 text-primary"
                            : p.type === "renewal"
                              ? "bg-indigo-100 text-indigo-700"
                              : "bg-amber-100 text-amber-700"
                        }`}
                      >
                        {p.type}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-bold text-success">
                      {formatINR(p.amount)}
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:bg-destructive/10"
                        aria-label={`Delete payment for ${p.memberName || p.memberId}`}
                        onClick={() => setDeletingPayment(p)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>

          {/* Mobile Card View */}
          <div className="module-record-list md:hidden">
            {filtered.length === 0 ? (
              <div className="py-8 text-center text-muted-foreground">
                <EmptyRecords>
                  {search ? "No payments match this search." : "No payment records yet."}
                </EmptyRecords>
              </div>
            ) : (
              filtered.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between border-b pb-3">
                    <div>
                      <div className="font-semibold">{p.memberName || "Unknown"}</div>
                      <div className="text-[10px] text-muted-foreground">{p.memberId || "N/A"}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-bold text-success">{formatINR(p.amount)}</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <div className="text-xs text-muted-foreground">Date & Time</div>
                      <div className="flex items-center gap-1 font-medium">
                        <Calendar className="h-3 w-3 text-muted-foreground" />
                        {p.createdAt ? formatTimestamp(p.createdAt) : "---"}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">Plan</div>
                      <Badge variant="outline" className="font-normal mt-0.5">
                        {p.planLabel}
                      </Badge>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">Method</div>
                      <div className="flex items-center gap-1 font-medium">
                        <CreditCard className="h-3 w-3 text-muted-foreground" />
                        {p.method}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">Type</div>
                      <Badge
                        variant="secondary"
                        className={`capitalize mt-0.5 ${
                          p.type === "initial"
                            ? "bg-primary/10 text-primary"
                            : p.type === "renewal"
                              ? "bg-indigo-100 text-indigo-700"
                              : "bg-amber-100 text-amber-700"
                        }`}
                      >
                        {p.type}
                      </Badge>
                    </div>
                  </div>

                  <div className="mt-1 flex justify-end pt-2 border-t">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 w-8 p-0 border-destructive text-destructive hover:bg-destructive/10"
                      aria-label={`Delete payment for ${p.memberName || p.memberId}`}
                      onClick={() => setDeletingPayment(p)}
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
      <ConfirmDialog
        isOpen={deletingPayment !== null}
        onClose={() => setDeletingPayment(null)}
        onConfirm={() => {
          if (deletingPayment) {
            deletePaymentM.mutate(deletingPayment.id);
          }
        }}
        title="Delete Payment Record?"
        description={
          deletingPayment
            ? `Are you sure you want to delete the payment record of ₹${deletingPayment.amount} for ${deletingPayment.memberName || "Unknown"}? This action cannot be undone.`
            : ""
        }
        confirmText="Delete"
        isPending={deletePaymentM.isPending}
      />
    </ModulePage>
  );
}
