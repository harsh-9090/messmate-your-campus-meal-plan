import { AdminDialogContent } from "@/components/admin/AdminDialog";
import { ModulePage, ModuleRead } from "@/components/admin/ModulePage";
import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { configApi } from "@/lib/messmate/api";
import { useAuth } from "@/lib/messmate/auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useQuery } from "@tanstack/react-query";

export const Route = createFileRoute("/admin/settings")({
  head: () => ({ meta: [{ title: "Settings - Mom's Kitchen Admin" }] }),
  component: AdminSettingsPage,
});

function AdminSettingsPage() {
  const qc = useQueryClient();
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState("");

  const resetM = useMutation({
    mutationFn: () => configApi.factoryReset(),
    onSuccess: () => {
      qc.clear();
      toast.success("Factory reset complete. Logging out...");
      useAuth.getState().logout();
      window.location.href = "/login";
    },
    onError: (err) => {
      toast.error(err.message || "Failed to reset system");
    },
  });

  return (
    <ModulePage
      title="Settings"
      description="Manage published contact information and system maintenance."
    >
      <Tabs defaultValue="brand" className="space-y-6">
        <TabsList>
          <TabsTrigger value="brand">Public details</TabsTrigger>
          <TabsTrigger value="system">System</TabsTrigger>
        </TabsList>

        <TabsContent value="brand">
          <BrandSettingsForm />
        </TabsContent>

        <TabsContent value="system">
          <div className="pt-4">
            <Card className="p-6 border-destructive/20 bg-destructive/5 relative overflow-hidden">
              <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                  <h3 className="font-display text-xl font-bold text-destructive flex items-center gap-2">
                    <ShieldAlert className="w-5 h-5" /> Factory reset
                  </h3>
                  <p className="text-sm text-destructive mt-1 max-w-xl font-medium">
                    Performing a Factory Reset will permanently wipe all operational data (members,
                    scan logs, payments, etc.) but retain admin accounts and configurations.
                  </p>
                </div>
                <Button
                  variant="destructive"
                  size="lg"
                  className="shrink-0 shadow-lg shadow-destructive/20"
                  onClick={() => {
                    setResetConfirmText("");
                    setResetDialogOpen(true);
                  }}
                >
                  Factory Reset System
                </Button>
              </div>
            </Card>
          </div>

          <Dialog open={resetDialogOpen} onOpenChange={setResetDialogOpen}>
            <AdminDialogContent className="sm:max-w-md rounded-2xl border-destructive/20">
              <DialogHeader>
                <div className="mx-auto bg-destructive/10 p-3 rounded-full mb-2 w-12 h-12 flex items-center justify-center">
                  <ShieldAlert className="text-destructive w-6 h-6" />
                </div>
                <DialogTitle className="text-center text-xl">Factory reset system?</DialogTitle>
              </DialogHeader>

              <div className="space-y-4 py-2">
                <DialogDescription className="text-sm text-muted-foreground text-center">
                  This action <span className="font-bold text-foreground">cannot be undone</span>.
                  This will permanently delete all students, scan logs, subscriptions, and payments.
                </DialogDescription>

                <div className="bg-muted p-4 rounded-xl border space-y-2">
                  <p className="text-sm font-medium">
                    Type{" "}
                    <span className="font-bold font-mono bg-background px-1.5 py-0.5 rounded text-destructive select-all">
                      FACTORY RESET
                    </span>{" "}
                    to confirm.
                  </p>
                  <input
                    type="text"
                    className="w-full h-10 px-3 rounded-lg border bg-background font-mono text-sm focus:outline-none focus:ring-2 focus:ring-destructive/20"
                    value={resetConfirmText}
                    onChange={(e) => setResetConfirmText(e.target.value)}
                    aria-label="Factory reset confirmation phrase"
                    placeholder="FACTORY RESET"
                  />
                </div>
              </div>

              <DialogFooter className="flex-col sm:flex-row gap-2">
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => setResetDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  className="w-full"
                  disabled={resetConfirmText !== "FACTORY RESET" || resetM.isPending}
                  onClick={() => resetM.mutate()}
                >
                  {resetM.isPending ? "Resetting..." : "Yes, Wipe All Data"}
                </Button>
              </DialogFooter>
            </AdminDialogContent>
          </Dialog>
        </TabsContent>
      </Tabs>
    </ModulePage>
  );
}

function BrandSettingsForm() {
  const qc = useQueryClient();
  const [formData, setFormData] = useState({
    contactNumber: "",
    address: "",
    openingHours: "",
    facebookUrl: "",
    instagramUrl: "",
  });

  const brand = useQuery({
    queryKey: ["brandConfig"],
    queryFn: () => configApi.getBrandConfig(),
  });

  const data = brand.data;
  useEffect(() => {
    if (data) {
      setFormData(data);
    }
  }, [data]);

  const updateM = useMutation({
    mutationFn: (config: typeof formData) => configApi.updateBrandConfig(config),
    onSuccess: (updated) => {
      qc.setQueryData(["brandConfig"], updated);
      toast.success("Brand configuration updated successfully");
    },
    onError: (err) => {
      toast.error(err.message || "Failed to update configuration");
    },
  });

  return (
    <ModuleRead query={brand} label="Public contact details">
      <Card className="p-5 sm:p-6 max-w-3xl">
        <div className="space-y-6 max-w-2xl">
          <div>
            <h3 className="text-lg font-medium">Footer contact details</h3>
            <p className="text-sm text-muted-foreground">
              These details will be displayed publicly on the website footer.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="contactNumber">Contact Number</Label>
              <Input
                id="contactNumber"
                value={formData.contactNumber}
                onChange={(e) => setFormData({ ...formData, contactNumber: e.target.value })}
                placeholder="+91 98765 43210"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="openingHours">Opening Hours</Label>
              <Input
                id="openingHours"
                value={formData.openingHours}
                onChange={(e) => setFormData({ ...formData, openingHours: e.target.value })}
                placeholder="Mon-Sun: 8:00 AM - 11:30 PM"
              />
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="address">Physical Address</Label>
              <Textarea
                id="address"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                placeholder="123 Campus Road..."
                rows={3}
              />
            </div>

            <fieldset className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4 border-t pt-3">
              <legend className="pr-2 font-semibold">Social links</legend>
              <div className="space-y-2">
                <Label htmlFor="facebookUrl">Facebook URL</Label>
                <Input
                  id="facebookUrl"
                  value={formData.facebookUrl}
                  onChange={(e) => setFormData({ ...formData, facebookUrl: e.target.value })}
                  placeholder="https://facebook.com/..."
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="instagramUrl">Instagram URL</Label>
                <Input
                  id="instagramUrl"
                  value={formData.instagramUrl}
                  onChange={(e) => setFormData({ ...formData, instagramUrl: e.target.value })}
                  placeholder="https://www.instagram.com/momskitchenalandi?igsh=bmJ3YTlldTQ4NXpn"
                />
              </div>
            </fieldset>
          </div>

          <Button onClick={() => updateM.mutate(formData)} disabled={updateM.isPending}>
            {updateM.isPending ? "Saving..." : "Save public details"}
          </Button>
        </div>
      </Card>
    </ModuleRead>
  );
}
