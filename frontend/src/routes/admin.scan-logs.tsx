import { StatusBadge, RecordSearch, EmptyRecords } from "@/components/admin/RecordControls";
import { Table } from "@/components/ui/table";
import { ModulePage, ModuleRead } from "@/components/admin/ModulePage";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { scanApi } from "@/lib/messmate/api";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { todayISO, formatTimestamp } from "@/lib/messmate/dateHelpers";
import { useSSE } from "@/lib/messmate/useSSE";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/scan-logs")({
  head: () => ({ meta: [{ title: "Scan Logs - Mom's Kitchen Admin" }] }),
  component: ScanLogsPage,
});

const REASONS = [
  "all",
  "UNPAID",
  "EXPIRED",
  "NOT_IN_PLAN",
  "WRONG_TIME",
  "ALREADY_USED",
  "INVALID_TOKEN",
];

function ScanStatus({ status }: { status: string }) {
  const allowed = status === "allowed";
  const Icon = allowed ? CheckCircle2 : XCircle;
  return (
    <StatusBadge tone={allowed ? "success" : "error"}>
      <Icon size={13} aria-hidden="true" />
      {status}
    </StatusBadge>
  );
}

function ScanLogsPage() {
  useSSE({ notifyMembers: false });
  const [activeTab, setActiveTab] = useState<"feed" | "stats">("feed");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [dateMode, setDateMode] = useState<"all" | "today" | "custom">("all");
  const [customDate, setCustomDate] = useState(todayISO());

  const dateParam =
    dateMode === "today" ? todayISO() : dateMode === "custom" ? customDate : undefined;

  const allQ = useQuery({
    queryKey: ["logs", "recent", dateMode, dateParam],
    queryFn: () => scanApi.logs({ date: dateParam, limit: 500 }),
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });
  const todayQ = useQuery({
    queryKey: ["logs", "today"],
    queryFn: () => scanApi.logs({ date: todayISO(), limit: 500 }),
    enabled: dateMode !== "today",
    refetchInterval: dateMode !== "today" ? 60_000 : false,
    refetchIntervalInBackground: false,
  });

  const logs = useMemo(() => allQ.data ?? [], [allQ.data]);
  const todayLogs = dateMode === "today" ? logs : (todayQ.data ?? []);

  const filtered = useMemo(
    () =>
      logs.filter((l) => {
        if (
          search &&
          !l.memberName.toLowerCase().includes(search.toLowerCase()) &&
          !l.memberId.toLowerCase().includes(search.toLowerCase())
        )
          return false;
        if (filter === "all") return true;
        if (filter === "allowed") return l.status === "allowed";
        return l.denialCode === filter;
      }),
    [logs, search, filter],
  );

  const byCode: Record<string, number> = {};
  todayLogs
    .filter((l) => l.status === "denied")
    .forEach((l) => {
      byCode[l.denialCode || "OTHER"] = (byCode[l.denialCode || "OTHER"] || 0) + 1;
    });

  return (
    <ModulePage
      title="Scan Logs"
      description="Review the latest 500 dining checks for the selected dates."
      actions={
        <div className="flex border p-1 bg-slate-50 dark:bg-slate-900 rounded-lg w-full sm:w-auto max-w-sm shrink-0 overflow-hidden">
          <button
            aria-pressed={activeTab === "feed"}
            onClick={() => setActiveTab("feed")}
            className={`flex-1 sm:flex-initial px-2.5 sm:px-4 py-1.5 text-[11px] sm:text-xs font-bold transition-all rounded-md cursor-pointer flex items-center justify-center gap-1 ${
              activeTab === "feed"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Scan feed
          </button>
          <button
            aria-pressed={activeTab === "stats"}
            onClick={() => setActiveTab("stats")}
            className={`flex-1 sm:flex-initial px-2.5 sm:px-4 py-1.5 text-[11px] sm:text-xs font-bold transition-all rounded-md cursor-pointer flex items-center justify-center gap-1 ${
              activeTab === "stats"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Shift Statistics
          </button>
        </div>
      }
    >
      {activeTab === "stats" ? (
        <ModuleRead query={dateMode === "today" ? allQ : todayQ} label="Shift statistics">
          <div className="space-y-4">
            {/* Metrics Grid Cards: 2-Columns on Mobile, 3-Columns on Desktop */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
              <Card className="p-4 shadow-sm border">
                <div className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">
                  Allowed today
                </div>
                <div className="font-display text-3xl font-bold text-success mt-1">
                  {todayLogs.filter((l) => l.status === "allowed").length}
                </div>
              </Card>
              <Card className="p-4 shadow-sm border">
                <div className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">
                  Denied today
                </div>
                <div className="font-display text-3xl font-bold text-destructive mt-1">
                  {todayLogs.filter((l) => l.status === "denied").length}
                </div>
              </Card>
              <Card className="p-4 shadow-sm border col-span-2 sm:col-span-1">
                <div className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">
                  Total scans today
                </div>
                <div className="font-display text-3xl font-bold mt-1">{todayLogs.length}</div>
              </Card>
            </div>

            {/* Denials by Reason breakdown */}
            <Card className="p-6 shadow-sm border bg-card">
              {(() => {
                const totalDenials = Object.values(byCode).reduce((a, b) => a + b, 0);
                return (
                  <>
                    <div className="flex items-center justify-between border-b pb-3 mb-4">
                      <h3 className="font-display text-lg font-bold text-foreground">
                        Denials by reason (today)
                      </h3>
                      {totalDenials > 0 && (
                        <Badge className="bg-destructive/10 text-destructive border-destructive/20 font-bold px-2.5 py-0.5 text-xs hover:bg-destructive/10">
                          Total: {totalDenials}
                        </Badge>
                      )}
                    </div>

                    {totalDenials === 0 ? (
                      <p className="text-sm text-muted-foreground py-4 text-center">
                        No denials today.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {Object.entries(byCode).map(([code, n]) => {
                          const percentage =
                            totalDenials > 0 ? Math.round((n / totalDenials) * 100) : 0;

                          const reasonMeta = {
                            title: code.replace(/_/g, " "),
                            color: "bg-destructive",
                            borderColor: "border-destructive/20",
                            bgColor: "bg-destructive/5",
                          };

                          if (
                            code === "WRONG_TIME" ||
                            code === "WRONG_MEAL" ||
                            code === "WRONG_MEAL_QR"
                          ) {
                            reasonMeta.color = "bg-amber-500";
                            reasonMeta.borderColor = "border-amber-500/20";
                            reasonMeta.bgColor = "bg-amber-500/5";
                          } else if (
                            code === "EXPIRED" ||
                            code === "UNPAID" ||
                            code === "INVALID_TOKEN"
                          ) {
                            reasonMeta.color = "bg-red-500";
                            reasonMeta.borderColor = "border-red-500/20";
                            reasonMeta.bgColor = "bg-red-500/5";
                          } else if (code === "ALREADY_USED") {
                            reasonMeta.color = "bg-orange-500";
                            reasonMeta.borderColor = "border-orange-500/20";
                            reasonMeta.bgColor = "bg-orange-500/5";
                          }

                          return (
                            <div
                              key={code}
                              className={cn(
                                "rounded-xl border p-4 flex flex-col justify-between transition-all duration-200 hover:shadow-xs",
                                reasonMeta.borderColor,
                                reasonMeta.bgColor,
                              )}
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <span className="text-[9px] uppercase font-extrabold tracking-wider text-muted-foreground/80">
                                    Reason Code
                                  </span>
                                  <h4 className="font-bold text-sm text-foreground mt-0.5 capitalize">
                                    {reasonMeta.title.toLowerCase()}
                                  </h4>
                                </div>
                                <div className="text-right">
                                  <span className="text-lg font-black text-foreground">{n}</span>
                                  <span className="text-xs text-muted-foreground block font-semibold">
                                    {percentage}%
                                  </span>
                                </div>
                              </div>

                              {/* Progress Bar */}
                              <div className="mt-3 space-y-1">
                                <div className="h-1.5 w-full bg-muted dark:bg-muted/10 rounded-full overflow-hidden">
                                  <div
                                    className={cn(
                                      "h-full rounded-full transition-all duration-300",
                                      reasonMeta.color,
                                    )}
                                    style={{ width: `${percentage}%` }}
                                  />
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                );
              })()}
            </Card>
          </div>
        </ModuleRead>
      ) : (
        <Card className="shadow-sm border animate-fade-in overflow-hidden">
          {/* Filters Area */}
          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 border-b p-4">
            <RecordSearch
              className="w-full sm:w-64"
              label="Search member name or ID"
              placeholder="Search member name or ID…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            {/* Status Dropdown */}
            <Select value={filter} onValueChange={setFilter}>
              <SelectTrigger aria-label="Scan result" className="w-full sm:w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="allowed">Allowed only</SelectItem>
                {REASONS.slice(1).map((r) => (
                  <SelectItem key={r} value={r}>
                    {r}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Date Filter Dropdown */}
            <Select value={dateMode} onValueChange={(val) => setDateMode(val as typeof dateMode)}>
              <SelectTrigger aria-label="Date range" className="w-full sm:w-44">
                <SelectValue placeholder="Date Filter" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Dates</SelectItem>
                <SelectItem value="today">Today</SelectItem>
                <SelectItem value="custom">Specific Date</SelectItem>
              </SelectContent>
            </Select>

            {/* Conditional Date Picker Input */}
            {dateMode === "custom" && (
              <Input
                aria-label="Scan date"
                type="date"
                className="w-full sm:w-44 animate-slide-in"
                value={customDate}
                onChange={(e) => setCustomDate(e.target.value)}
              />
            )}
          </div>

          <ModuleRead query={allQ} label="Scan history">
            {/* Desktop Table View */}
            <Table
              regionLabel="Scan history table"
              containerClassName="max-h-[600px] overflow-auto hidden md:block"
              className="w-full text-sm"
            >
              <thead className="sticky top-0 bg-muted/95 text-xs uppercase tracking-wider text-muted-foreground border-b z-10 font-bold">
                <tr>
                  <th className="px-4 py-2 text-left">Time</th>
                  <th className="px-4 py-2 text-left">Member</th>
                  <th className="px-4 py-2 text-left">Meal</th>
                  <th className="px-4 py-2 text-left">Status</th>
                  <th className="px-4 py-2 text-left">Reason</th>
                </tr>
              </thead>
              <tbody>
                {allQ.isLoading && (
                  <tr>
                    <td colSpan={5} className="py-10 text-center">
                      <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" />
                    </td>
                  </tr>
                )}
                {filtered.map((l) => (
                  <tr key={l.id} className="border-t hover:bg-muted/5 transition-all">
                    <td className="px-4 py-2 text-xs text-muted-foreground">
                      {formatTimestamp(l.timestamp)}
                    </td>
                    <td className="px-4 py-2">
                      <div className="font-semibold">{l.memberName}</div>
                      <div className="text-xs text-muted-foreground">{l.memberId}</div>
                    </td>
                    <td className="px-4 py-2 font-medium">{l.meal}</td>
                    <td className="px-4 py-2">
                      <ScanStatus status={l.status} />
                    </td>
                    <td className="px-4 py-2 text-xs">
                      {l.denialCode && (
                        <Badge
                          variant="outline"
                          className="mr-1 text-[10px] font-bold border-destructive/30 text-destructive"
                        >
                          {l.denialCode}
                        </Badge>
                      )}
                      <span className="text-muted-foreground font-medium">{l.denialReason}</span>
                    </td>
                  </tr>
                ))}
                {!allQ.isLoading && filtered.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-sm text-muted-foreground">
                      <EmptyRecords>No scans match these filters</EmptyRecords>
                    </td>
                  </tr>
                )}
              </tbody>
            </Table>

            {/* Mobile Card View */}
            <div className="grid grid-cols-1 gap-3 p-4 md:hidden">
              {allQ.isLoading && (
                <div className="py-10 text-center">
                  <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" />
                </div>
              )}
              {filtered.map((l) => (
                <div
                  key={l.id}
                  className="flex flex-col gap-2 rounded-xl border bg-card p-3 shadow-sm hover:bg-muted/5 transition-all"
                >
                  <div className="flex items-center justify-between border-b pb-2">
                    <div className="text-[10px] text-muted-foreground font-semibold">
                      {formatTimestamp(l.timestamp)}
                    </div>
                    <ScanStatus status={l.status} />
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-bold text-sm">{l.memberName}</div>
                      <div className="text-[10px] text-muted-foreground">{l.memberId}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        {l.meal}
                      </div>
                    </div>
                  </div>
                  {l.status === "denied" && (
                    <div className="mt-1 rounded-md bg-destructive/5 p-2 text-[10px]">
                      {l.denialCode && (
                        <Badge
                          variant="outline"
                          className="mr-1 text-[9px] border-destructive/30 text-destructive font-bold"
                        >
                          {l.denialCode}
                        </Badge>
                      )}
                      <span className="text-destructive/80 font-bold">{l.denialReason}</span>
                    </div>
                  )}
                </div>
              ))}
              {!allQ.isLoading && filtered.length === 0 && (
                <div className="py-8 text-center text-sm text-muted-foreground">
                  <EmptyRecords>No scans match these filters</EmptyRecords>
                </div>
              )}
            </div>
          </ModuleRead>
        </Card>
      )}
    </ModulePage>
  );
}
