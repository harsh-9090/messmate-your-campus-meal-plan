import { AdminDialogContent } from "@/components/admin/AdminDialog";
import { ModulePage, ModuleRead } from "@/components/admin/ModulePage";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { configApi, reportsApi } from "@/lib/messmate/api";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { PlanIcons } from "@/components/messmate/PlanBadge";
import { formatINR, formatTime12h } from "@/lib/messmate/dateHelpers";
import { toast } from "sonner";
import { Plus, Edit2, Loader2, Trash2, Power, PowerOff, Sun, Utensils, Moon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { MEALS } from "@/lib/messmate/constants";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Dialog, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useState } from "react";
import type { Meal, Plan } from "@/lib/messmate/types";
import { ConfirmDialog } from "@/components/messmate/ConfirmDialog";

export const Route = createFileRoute("/admin/plan-config")({
  head: () => ({ meta: [{ title: "Plan Config - Mom's Kitchen Admin" }] }),
  component: PlanConfigPage,
});

function PlanConfigPage() {
  const qc = useQueryClient();
  const plansQ = useQuery({ queryKey: ["plans"], queryFn: () => configApi.listPlans() });
  const windowsQ = useQuery({ queryKey: ["windows"], queryFn: () => configApi.listWindows() });
  const overviewQ = useQuery({
    queryKey: ["reports", "overview"],
    queryFn: () => reportsApi.overview(),
  });

  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Plan | null>(null);
  const [deletingPlan, setDeletingPlan] = useState<Plan | null>(null);

  const plans = plansQ.data ?? [];
  const windows = windowsQ.data ?? [];
  const byPlan = overviewQ.data?.byPlan ?? [];

  const updateWindowM = useMutation({
    mutationFn: ({
      meal,
      startTime,
      endTime,
      guestPrice,
    }: {
      meal: Meal;
      startTime: string;
      endTime: string;
      guestPrice?: number;
    }) => configApi.updateWindow(meal, startTime, endTime, guestPrice),
    onSuccess: (_, v) => {
      toast.success(`${v.meal} window updated`);
      qc.invalidateQueries({ queryKey: ["windows"] });
    },
    onError: (e) => toast.error(e?.message ?? "Failed"),
  });

  const deactivatePlanM = useMutation({
    mutationFn: ({ planId, isActive }: { planId: string; isActive: boolean }) =>
      configApi.updatePlan(planId, { isActive }),
    onSuccess: (_, v) => {
      toast.success(v.isActive ? "Plan activated" : "Plan deactivated");
      qc.invalidateQueries({ queryKey: ["plans"] });
    },
    onError: (e) => toast.error(e?.message ?? "Failed"),
  });

  const deletePlanM = useMutation({
    mutationFn: (planId: string) => configApi.removePlan(planId),
    onSuccess: () => {
      setDeletingPlan(null);
      toast.success("Plan deleted permanently");
      qc.invalidateQueries({ queryKey: ["plans"] });
    },
    onError: (e) => toast.error(e?.message ?? "Failed to delete"),
  });

  const invalidate = () => qc.invalidateQueries({ queryKey: ["plans"] });

  return (
    <ModulePage
      title="Plan Configuration"
      description="Manage subscription terms, dining windows and guest prices."
      actions={
        <Button onClick={() => setAdding(true)} className="gap-2">
          <Plus className="h-4 w-4" /> Add Plan
        </Button>
      }
    >
      <ModuleRead query={plansQ} label="Subscription plans">
        <Card className="p-5">
          <h3 className="mb-4 font-display text-lg font-bold">Subscription Plans</h3>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {plans.length === 0 && (
              <p className="text-sm text-muted-foreground">No subscription plans configured.</p>
            )}
            {plans.map((p) => {
              const count = byPlan.find((b) => b.planId === p.planId)?.count ?? 0;
              return (
                <div
                  key={p.planId}
                  className={`group relative rounded-xl border p-3 sm:p-4 transition-all ${p.isActive ? "hover:border-primary/50" : "bg-muted/40"}`}
                >
                  <div className="flex items-start justify-between gap-1">
                    <div>
                      <div className="flex flex-wrap items-center gap-1 sm:gap-2">
                        <div className="font-display text-sm sm:text-lg font-bold leading-tight">
                          {p.label}
                        </div>
                        {!p.isActive && (
                          <Badge variant="outline" className="text-[11px] min-h-5 px-1">
                            Inactive
                          </Badge>
                        )}
                        {p.dietType === "Non-Veg" && (
                          <Badge variant="destructive" className="text-[11px] min-h-5 px-1">
                            Non-Veg
                          </Badge>
                        )}
                        {p.dietType === "Both" && (
                          <Badge variant="secondary" className="text-[11px] min-h-5 px-1">
                            Both
                          </Badge>
                        )}
                        {(!p.dietType || p.dietType === "Veg") && (
                          <Badge
                            variant="outline"
                            className="text-[11px] min-h-5 px-1 text-success border-success/30 bg-success/10"
                          >
                            Veg
                          </Badge>
                        )}
                      </div>
                      <div className="mt-1">
                        <PlanIcons plan={p} />
                      </div>
                    </div>
                    <Badge variant="secondary" className="text-[10px] sm:text-xs shrink-0">
                      {overviewQ.data ? count : "—"} members
                    </Badge>
                  </div>
                  <div className="mt-4 flex items-center justify-between gap-1">
                    <div>
                      <div className="text-[10px] text-muted-foreground uppercase tracking-wider">
                        Price for {p.durationMonths ?? 1} mo
                      </div>
                      <div className="text-base sm:text-lg font-bold text-primary leading-tight">
                        {formatINR(p.pricePerMonth)}
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        aria-label={`Edit ${p.label}`}
                        onClick={() => setEditing(p)}
                      >
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:bg-destructive/10"
                        aria-label={`Delete ${p.label}`}
                        onClick={() => setDeletingPlan(p)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </ModuleRead>
      {/* Meal Windows same as before */}
      <ModuleRead query={windowsQ} label="Meal windows">
        <Card className="p-5 sm:p-6 overflow-hidden relative">
          <div className="mb-6">
            <h3 className="font-display text-xl font-bold">Meal Time Windows</h3>
            <p className="text-sm text-muted-foreground mt-1">
              Changes to scan times and guest prices save when you leave a field.
            </p>
          </div>

          <div className="grid gap-4 sm:gap-6">
            {windows.length === 0 && (
              <p className="text-sm text-muted-foreground">No meal windows configured.</p>
            )}
            {windows.map((w) => {
              return (
                <div
                  key={w.meal}
                  className="group relative rounded-2xl border bg-card p-5 transition-all hover:shadow-md"
                >
                  <div className="grid lg:grid-cols-[minmax(0,1fr)_auto] items-center gap-6">
                    <div className="flex items-center gap-4">
                      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary shadow-sm group-hover:scale-105 transition-transform">
                        {w.meal === "Breakfast" && <Sun className="h-6 w-6" />}
                        {w.meal === "Lunch" && <Utensils className="h-6 w-6" />}
                        {w.meal === "Dinner" && <Moon className="h-6 w-6" />}
                      </div>
                      <div>
                        <div className="font-display text-lg font-bold leading-tight">{w.meal}</div>
                        <div className="text-xs text-muted-foreground mt-0.5 font-medium">
                          Current: {formatTime12h(w.startTime)} – {formatTime12h(w.endTime)}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-stretch sm:items-end gap-4">
                      <div className="space-y-1.5">
                        <Label
                          htmlFor={`start-${w.meal}`}
                          className="text-xs font-semibold text-muted-foreground"
                        >
                          Start Time
                        </Label>
                        <div className="relative">
                          <Input
                            id={`start-${w.meal}`}
                            type="time"
                            defaultValue={w.startTime}
                            className="h-11 w-full sm:w-28 bg-muted/30 border-transparent focus:bg-background rounded-xl transition-all"
                            onBlur={(e) => {
                              if (e.target.value !== w.startTime)
                                updateWindowM.mutate({
                                  meal: w.meal,
                                  startTime: e.target.value,
                                  endTime: w.endTime,
                                  guestPrice: w.guestPrice,
                                });
                            }}
                          />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <Label
                          htmlFor={`end-${w.meal}`}
                          className="text-xs font-semibold text-muted-foreground"
                        >
                          End Time
                        </Label>
                        <div className="relative">
                          <Input
                            id={`end-${w.meal}`}
                            type="time"
                            defaultValue={w.endTime}
                            className="h-11 w-full sm:w-28 bg-muted/30 border-transparent focus:bg-background rounded-xl transition-all"
                            onBlur={(e) => {
                              if (e.target.value !== w.endTime)
                                updateWindowM.mutate({
                                  meal: w.meal,
                                  startTime: w.startTime,
                                  endTime: e.target.value,
                                  guestPrice: w.guestPrice,
                                });
                            }}
                          />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <Label
                          htmlFor={`price-${w.meal}`}
                          className="text-xs font-semibold text-muted-foreground"
                        >
                          Guest Price (₹)
                        </Label>
                        <div className="relative">
                          <Input
                            id={`price-${w.meal}`}
                            type="number"
                            defaultValue={w.guestPrice !== undefined ? w.guestPrice : 120}
                            className="h-11 w-full sm:w-28 bg-muted/30 border-transparent focus:bg-background rounded-xl transition-all font-semibold"
                            onBlur={(e) => {
                              const val = parseInt(e.target.value);
                              if (!isNaN(val) && val !== w.guestPrice)
                                updateWindowM.mutate({
                                  meal: w.meal,
                                  startTime: w.startTime,
                                  endTime: w.endTime,
                                  guestPrice: val,
                                });
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </ModuleRead>
      <AddPlanDialog open={adding} onOpenChange={setAdding} onSaved={invalidate} />
      {editing && (
        <EditPlanDialog
          plan={editing}
          onClose={() => setEditing(null)}
          onSaved={invalidate}
          onDeactivate={(isActive) => deactivatePlanM.mutate({ planId: editing.planId, isActive })}
        />
      )}
      <ConfirmDialog
        isOpen={deletingPlan !== null}
        onClose={() => setDeletingPlan(null)}
        onConfirm={() => {
          if (deletingPlan) {
            deletePlanM.mutate(deletingPlan.planId);
          }
        }}
        title="Delete Plan?"
        description={
          deletingPlan
            ? `Are you sure you want to permanently delete the subscription plan "${deletingPlan.label}"? This action cannot be undone.`
            : ""
        }
        confirmText="Delete"
        isPending={deletePlanM.isPending}
      />
    </ModulePage>
  );
}

function AddPlanDialog({
  open,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSaved: () => void;
}) {
  const [planId, setPlanId] = useState("");
  const [label, setLabel] = useState("");
  const [price, setPrice] = useState("");
  const [duration, setDuration] = useState("1");
  const [dietType, setDietType] = useState<"Veg" | "Non-Veg" | "Both">("Veg");
  const [meals, setMeals] = useState<Meal[]>(["Breakfast", "Lunch", "Dinner"]);

  const createM = useMutation({
    mutationFn: () =>
      configApi.createPlan({
        planId,
        label,
        pricePerMonth: parseInt(price) || 0,
        durationMonths: parseInt(duration) || 1,
        dietType,
        meals,
      }),
    onSuccess: () => {
      toast.success("Plan created");
      onSaved();
      onOpenChange(false);
      setPlanId("");
      setLabel("");
      setPrice("");
      setDuration("1");
      setDietType("Veg");
    },
    onError: (e) => toast.error(e?.message ?? "Failed"),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <AdminDialogContent aria-describedby={undefined} className="sm:max-w-lg w-[95vw] rounded-2xl">
        <DialogHeader>
          <DialogTitle>Add New Plan</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="grid grid-cols-2 items-end gap-4">
            <div className="space-y-2">
              <Label htmlFor="add-plan-plan-id-e-g-vip-30">Plan ID</Label>
              <Input
                id="add-plan-plan-id-e-g-vip-30"
                placeholder="VIP_30"
                value={planId}
                onChange={(e) => setPlanId(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="add-plan-label-display-name">Display name</Label>
              <Input
                id="add-plan-label-display-name"
                placeholder="Premium Plan"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 items-end gap-4">
            <div className="space-y-2">
              <Label htmlFor="add-plan-price-for-duration">Price for duration (₹)</Label>
              <Input
                id="add-plan-price-for-duration"
                type="number"
                placeholder="2500"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="add-plan-duration-months">Duration (Months)</Label>
              <Input
                id="add-plan-duration-months"
                type="number"
                min="1"
                max="12"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="add-plan-diet">Diet Type</Label>
            <Select value={dietType} onValueChange={(v) => setDietType(v as typeof dietType)}>
              <SelectTrigger id="add-plan-diet">
                <SelectValue placeholder="Select Diet Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Veg">Veg Only</SelectItem>
                <SelectItem value="Non-Veg">Non-Veg Included</SelectItem>
                <SelectItem value="Both">Both (Choice)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Included Meals</Label>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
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
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => createM.mutate()}
            disabled={createM.isPending || !planId || !label || !price}
          >
            {createM.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Create Plan
          </Button>
        </DialogFooter>
      </AdminDialogContent>
    </Dialog>
  );
}

function EditPlanDialog({
  plan,
  onClose,
  onSaved,
  onDeactivate,
}: {
  plan: Plan;
  onClose: () => void;
  onSaved: () => void;
  onDeactivate: (isActive: boolean) => void;
}) {
  const [label, setLabel] = useState(plan.label);
  const [price, setPrice] = useState(plan.pricePerMonth.toString());
  const [duration, setDuration] = useState((plan.durationMonths ?? 1).toString());
  const [dietType, setDietType] = useState<"Veg" | "Non-Veg" | "Both">(plan.dietType || "Veg");
  const [meals, setMeals] = useState<Meal[]>(plan.meals);

  const saveM = useMutation({
    mutationFn: () =>
      configApi.updatePlan(plan.planId, {
        label,
        pricePerMonth: parseInt(price) || 0,
        durationMonths: parseInt(duration) || 1,
        dietType,
        meals,
      }),
    onSuccess: () => {
      toast.success("Plan updated");
      onSaved();
      onClose();
    },
    onError: (e) => toast.error(e?.message ?? "Failed"),
  });

  return (
    <Dialog open onOpenChange={onClose}>
      <AdminDialogContent aria-describedby={undefined} className="sm:max-w-lg w-[95vw] rounded-2xl">
        <DialogHeader>
          <DialogTitle>Edit {plan.label}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="edit-plan-label">Label</Label>
            <Input id="edit-plan-label" value={label} onChange={(e) => setLabel(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 items-end gap-4">
            <div className="space-y-2">
              <Label htmlFor="edit-plan-price-for-duration">Price for duration (₹)</Label>
              <Input
                id="edit-plan-price-for-duration"
                type="number"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-plan-duration-months">Duration (Months)</Label>
              <Input
                id="edit-plan-duration-months"
                type="number"
                min="1"
                max="12"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="edit-plan-diet">Diet Type</Label>
            <Select value={dietType} onValueChange={(v) => setDietType(v as typeof dietType)}>
              <SelectTrigger id="edit-plan-diet">
                <SelectValue placeholder="Select Diet Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Veg">Veg Only</SelectItem>
                <SelectItem value="Non-Veg">Non-Veg Included</SelectItem>
                <SelectItem value="Both">Both (Choice)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Included Meals</Label>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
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
          </div>
        </div>
        <DialogFooter className="flex-col sm:flex-row gap-2">
          <Button
            variant="outline"
            className="sm:mr-auto gap-2"
            onClick={() => {
              onDeactivate(!plan.isActive);
              onClose();
            }}
          >
            {plan.isActive ? <PowerOff className="h-4 w-4" /> : <Power className="h-4 w-4" />}
            {plan.isActive ? "Deactivate Plan" : "Activate Plan"}
          </Button>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={() => saveM.mutate()} disabled={saveM.isPending}>
              {saveM.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Save Changes
            </Button>
          </div>
        </DialogFooter>
      </AdminDialogContent>
    </Dialog>
  );
}
