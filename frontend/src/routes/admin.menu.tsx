import { ConfirmDialog } from "@/components/messmate/ConfirmDialog";
import { ModulePage, ModuleRead } from "@/components/admin/ModulePage";
import { createFileRoute } from "@tanstack/react-router";
import React, { useState, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { menusApi, configApi } from "@/lib/messmate/api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Loader2, Plus, X, Copy, Trash2, UtensilsCrossed, CalendarDays } from "lucide-react";
import { todayISO, formatDate, addDaysISO, formatTime12h } from "@/lib/messmate/dateHelpers";
import { cn } from "@/lib/utils";
import type { Meal, Menu } from "@/lib/messmate/types";

export const Route = createFileRoute("/admin/menu")({
  head: () => ({ meta: [{ title: "Menu Planner - Mom's Kitchen Admin" }] }),
  component: MenuPlannerPage,
});

interface MealConfig {
  items: string[];
  notes: string;
}

// Available configuration panels
const CONFIG_PANELS: { meal: Meal; dietType: "Veg" | "Non-Veg" }[] = [
  { meal: "Breakfast", dietType: "Veg" },
  { meal: "Lunch", dietType: "Veg" },
  { meal: "Lunch", dietType: "Non-Veg" },
  { meal: "Dinner", dietType: "Veg" },
  { meal: "Dinner", dietType: "Non-Veg" },
];

function MenuPlannerPage() {
  const qc = useQueryClient();
  const [selectedDate, setSelectedDate] = useState<string>(todayISO());

  const strip = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const track = strip.current;
    const day = track?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!track || !day) return;
    const centerDay = () => {
      track.scrollLeft = day.offsetLeft - (track.clientWidth - day.offsetWidth) / 2;
    };
    centerDay();
    const observer = new ResizeObserver(centerDay);
    observer.observe(track);
    return () => observer.disconnect();
  }, [selectedDate]);

  // Tag inputs state for each panel (key is meal_dietType)
  const [tagInputs, setTagInputs] = useState<Record<string, string>>({});

  // Calculate 14 days around selectedDate for horizontal slider (7 days before, 7 days after)
  const dateList = useMemo(() => {
    const list = [];
    for (let i = -4; i <= 9; i++) {
      list.push(addDaysISO(selectedDate, i));
    }
    return list;
  }, [selectedDate]);

  const startDate = dateList[0];
  const endDate = dateList[dateList.length - 1];

  // Fetch menus in the range to display dot/status cues on configured dates
  const menusQ = useQuery({
    queryKey: ["menus", "range", { startDate, endDate }],
    queryFn: () => menusApi.list({ startDate, endDate }),
  });

  const windowsQ = useQuery({ queryKey: ["windows"], queryFn: () => configApi.listWindows() });
  const windows = windowsQ.data ?? [];

  const menusMap = useMemo(() => {
    const map = new Map<string, Menu[]>();
    (menusQ.data ?? []).forEach((m) => {
      const list = map.get(m.date) ?? [];
      list.push(m);
      map.set(m.date, list);
    });
    return map;
  }, [menusQ.data]);

  // Current selected day's menu config
  const activeMenus = useMemo(() => {
    return menusMap.get(selectedDate) ?? [];
  }, [menusMap, selectedDate]);

  // Set up local form state dynamically based on activeMenus
  const [mealConfigs, setMealConfigs] = useState<Record<string, MealConfig>>({});

  // Hydrate local states once data is fetched or selectedDate changes
  React.useEffect(() => {
    const nextConfigs: Record<string, MealConfig> = {};

    CONFIG_PANELS.forEach(({ meal, dietType }) => {
      const key = `${meal}_${dietType}`;
      const m =
        activeMenus.find((x) => x.meal === meal && x.dietType === dietType) ||
        activeMenus.find((x) => x.meal === meal && !x.dietType && dietType === "Veg");
      nextConfigs[key] = {
        items: m?.items || [],
        notes: m?.notes || "",
      };
    });

    setMealConfigs(nextConfigs);
  }, [activeMenus, selectedDate]);

  // Mutation to save/update a specific meal menu
  const saveMenuM = useMutation({
    mutationFn: (args: { meal: Meal; dietType: "Veg" | "Non-Veg"; config: MealConfig }) =>
      menusApi.save({
        date: selectedDate,
        meal: args.meal,
        dietType: args.dietType,
        items: args.config.items,
        notes: args.config.notes,
      }),
    onSuccess: () => {
      toast.success("Menu saved successfully");
      qc.invalidateQueries({ queryKey: ["menus"] });
    },
    onError: () => {
      toast.error("Failed to save menu");
    },
  });

  const [deleteTarget, setDeleteTarget] = useState<Menu | null>(null);
  // Mutation to delete a single meal menu
  const deleteMenuM = useMutation({
    mutationFn: (id: number) => menusApi.remove(id),
    onSuccess: () => {
      setDeleteTarget(null);
      toast.success("Menu deleted successfully");
      qc.invalidateQueries({ queryKey: ["menus"] });
    },
    onError: () => toast.error("Could not delete the menu."),
  });

  const handleAddTag = (key: string) => {
    const val = (tagInputs[key] || "").trim();
    if (!val) return;

    // Support comma-separated item entries
    const newItems = val
      .split(",")
      .map((x) => x.trim())
      .filter((x) => x.length > 0);

    setMealConfigs((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        items: [...new Set([...(prev[key]?.items || []), ...newItems])],
      },
    }));

    setTagInputs((prev) => ({ ...prev, [key]: "" }));
  };

  const handleRemoveTag = (key: string, tag: string) => {
    setMealConfigs((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        items: prev[key].items.filter((x) => x !== tag),
      },
    }));
  };

  const handleSaveMeal = (meal: Meal, dietType: "Veg" | "Non-Veg", key: string) => {
    const config = mealConfigs[key];
    if (!config || config.items.length === 0) {
      toast.warning(`Please add at least one dish for ${meal} (${dietType})`);
      return;
    }
    saveMenuM.mutate({ meal, dietType, config });
  };

  const handleCopyYesterday = () => {
    const yesterdayStr = addDaysISO(selectedDate, -1);
    const yesterdayMenus = menusMap.get(yesterdayStr);

    if (!yesterdayMenus || yesterdayMenus.length === 0) {
      toast.info("No menu configured for yesterday to copy!");
      return;
    }

    const nextConfigs = { ...mealConfigs };
    yesterdayMenus.forEach((m) => {
      const dt = m.dietType || "Veg";
      const key = `${m.meal}_${dt}`;
      nextConfigs[key] = {
        items: m.items,
        notes: m.notes ?? "",
      };
    });

    setMealConfigs(nextConfigs);
    toast.success("Copied yesterday's menu! Don't forget to click Save.");
  };

  const getDayDetails = (dateStr: string) => {
    const d = new Date(dateStr);
    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    return {
      dayNum: d.getDate(),
      dayName: dayNames[d.getDay()],
    };
  };

  return (
    <ModulePage
      title="Menu Planner"
      description="Edit dishes and kitchen notes for each meal and service date."
      actions={
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
          {/* Quick Date Picker Input */}
          <Input
            aria-label="Menu service date"
            type="date"
            className="w-full sm:w-auto"
            value={selectedDate}
            onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
          />
          <Button
            variant="outline"
            size="sm"
            onClick={handleCopyYesterday}
            className="flex items-center justify-center gap-1.5 h-10 w-full sm:w-auto cursor-pointer"
          >
            <Copy className="h-4 w-4" /> Copy Yesterday
          </Button>
        </div>
      }
    >
      {/* Date Horizon Slider */}
      <Card className="p-3 border-border bg-card shadow-sm overflow-hidden">
        <div className="flex items-center justify-between gap-1 mb-2 px-1 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          <span className="flex items-center gap-1">
            <CalendarDays className="h-3.5 w-3.5" /> Service dates
          </span>
          <span className="text-[10px] text-primary bg-primary/10 rounded-full px-2 py-0.5 font-medium">
            IST
          </span>
        </div>
        <div className="relative flex items-center">
          <div
            ref={strip}
            className="relative flex w-full gap-2 overflow-x-auto pb-1 scrollbar-none snap-x"
          >
            {dateList.map((dateStr) => {
              const { dayNum, dayName } = getDayDetails(dateStr);
              const isActive = dateStr === selectedDate;
              const hasConfig = (menusMap.get(dateStr) ?? []).length > 0;

              return (
                <button
                  key={dateStr}
                  aria-pressed={isActive}
                  aria-label={formatDate(dateStr) + (hasConfig ? ", menu saved" : "")}
                  onClick={() => setSelectedDate(dateStr)}
                  className={cn(
                    "flex flex-col items-center justify-center shrink-0 w-16 py-2.5 rounded-xl border text-center transition-all duration-200 snap-center relative",
                    isActive
                      ? "bg-primary border-primary text-primary-foreground"
                      : "bg-background hover:bg-accent border-muted/40 text-muted-foreground hover:text-foreground",
                  )}
                >
                  <span className="text-[10px] uppercase font-bold tracking-wider">{dayName}</span>
                  <span className="text-lg font-black mt-0.5">{dayNum}</span>

                  {/* Indicator Dot if this date already has menu items configured */}
                  {hasConfig && (
                    <span
                      className={cn(
                        "absolute bottom-1.5 h-1.5 w-1.5 rounded-full",
                        isActive ? "bg-primary-foreground" : "bg-primary dark:bg-success",
                      )}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </Card>

      <h2 className="text-xl font-semibold">{formatDate(selectedDate)}</h2>
      <ModuleRead query={windowsQ} label="Meal windows" />
      <ModuleRead query={menusQ} label="Menus">
        {/* Meals Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {CONFIG_PANELS.map(({ meal, dietType }) => {
            const key = `${meal}_${dietType}`;
            const config = mealConfigs[key] || { items: [], notes: "" };
            const dbMenu = activeMenus.find(
              (m) =>
                m.meal === meal && (m.dietType === dietType || (!m.dietType && dietType === "Veg")),
            );
            const isSaving =
              saveMenuM.isPending &&
              saveMenuM.variables?.meal === meal &&
              saveMenuM.variables?.dietType === dietType;

            return (
              <Card
                key={key}
                className={cn(
                  "flex flex-col overflow-hidden border-border bg-card shadow-sm hover:shadow-md transition-all duration-200",
                  config.items.length > 0 && "border-primary/20",
                )}
              >
                {/* Meal Header */}
                <div className="flex items-center justify-between p-4 border-b bg-muted/20">
                  <div className="flex items-center gap-2">
                    <div className="grid h-8 w-8 place-items-center rounded-lg bg-primary/10 text-primary">
                      <UtensilsCrossed className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="font-display font-bold leading-tight flex items-center gap-1.5">
                        {meal}
                        <Badge
                          variant={dietType === "Veg" ? "default" : "destructive"}
                          className="text-[9px] px-1 h-3.5 leading-none"
                        >
                          {dietType}
                        </Badge>
                      </h3>
                      <p className="text-[10px] text-muted-foreground uppercase tracking-wide">
                        {(() => {
                          const w = windows.find((x) => x.meal === meal);
                          return w
                            ? `${formatTime12h(w.startTime)} - ${formatTime12h(w.endTime)}`
                            : "";
                        })()}
                      </p>
                    </div>
                  </div>
                  {dbMenu && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-10 shrink-0 text-destructive hover:bg-destructive/10"
                      onClick={() => setDeleteTarget(dbMenu)}
                      aria-label={`Delete ${meal} ${dietType} menu`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>

                {/* Meal Body */}
                <div className="flex-1 p-5 space-y-4">
                  {/* Food Items Input */}
                  <div className="space-y-2">
                    <Label
                      htmlFor={`items-${key}`}
                      className="text-xs font-semibold text-muted-foreground uppercase tracking-wider"
                    >
                      Dishes / Food Items
                    </Label>
                    <div className="flex gap-2">
                      <Input
                        id={`items-${key}`}
                        placeholder="Add a dish…"
                        value={tagInputs[key] || ""}
                        onChange={(e) =>
                          setTagInputs((prev) => ({ ...prev, [key]: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddTag(key);
                          }
                        }}
                      />
                      <Button
                        size="icon"
                        variant="secondary"
                        className="size-10 shrink-0"
                        aria-label={`Add dish to ${dietType} ${meal}`}
                        onClick={() => handleAddTag(key)}
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>

                    {/* Render Tags */}
                    <div className="flex flex-wrap gap-1.5 pt-1.5 min-h-[4.5rem] content-start">
                      {config.items.length === 0 ? (
                        <span className="text-xs text-muted-foreground italic self-center mx-auto">
                          No dishes added yet. Enter items above.
                        </span>
                      ) : (
                        config.items.map((item) => (
                          <Badge
                            key={item}
                            variant="secondary"
                            className="pl-3 pr-0 max-w-full [overflow-wrap:anywhere] rounded-full text-xs font-medium border border-border flex items-center gap-1 group bg-background/50 hover:bg-background transition-all duration-150"
                          >
                            {item}
                            <button
                              aria-label={`Remove ${item}`}
                              onClick={() => handleRemoveTag(key, item)}
                              className="text-muted-foreground group-hover:text-destructive rounded-full grid size-10 shrink-0 place-items-center hover:bg-muted transition-all duration-150"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </Badge>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Special Note */}
                  <div className="space-y-2">
                    <Label
                      htmlFor={`notes-${key}`}
                      className="text-xs font-semibold text-muted-foreground uppercase tracking-wider"
                    >
                      Special Note / Sweets
                    </Label>
                    <Input
                      id={`notes-${key}`}
                      placeholder="e.g. Special Mango Halwa! 🥭"
                      value={config.notes}
                      onChange={(e) =>
                        setMealConfigs((prev) => ({
                          ...prev,
                          [key]: { ...prev[key], notes: e.target.value },
                        }))
                      }
                    />
                  </div>
                </div>

                {/* Meal Footer Save Button */}
                <div className="p-4 border-t bg-muted/10">
                  <Button
                    className="w-full font-bold shadow-sm"
                    disabled={isSaving}
                    onClick={() => handleSaveMeal(meal, dietType, key)}
                  >
                    {isSaving ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving Menu…
                      </>
                    ) : (
                      "Save Menu"
                    )}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      </ModuleRead>
      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Delete saved menu?"
        description={
          deleteTarget
            ? `Remove the ${deleteTarget.dietType || "Veg"} ${deleteTarget.meal} menu for ${formatDate(deleteTarget.date)}?`
            : ""
        }
        confirmText="Delete menu"
        isPending={deleteMenuM.isPending}
        onConfirm={() => deleteTarget && deleteMenuM.mutate(deleteTarget.id)}
      />
    </ModulePage>
  );
}
