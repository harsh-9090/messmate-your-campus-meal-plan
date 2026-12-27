import { ChartData } from "@/components/admin/ChartData";
import { chartTooltipProps } from "@/components/admin/chartTooltip";
import { ModulePage, ModuleRead } from "@/components/admin/ModulePage";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { reportsApi, membersApi } from "@/lib/messmate/api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/messmate/StatCard";
import {
  BarChart,
  Bar,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  PieChart,
  Pie,
  Legend,
  AreaChart,
  Area,
} from "recharts";
import {
  IndianRupee,
  TrendingUp,
  Wallet,
  ArrowUpRight,
  Loader2,
  PieChart as PieChartIcon,
  Repeat,
  Activity,
  FileText,
} from "lucide-react";
import { formatINR } from "@/lib/messmate/dateHelpers";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { format } from "date-fns";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/finance")({
  head: () => ({ meta: [{ title: "Finance & Analytics - Mom's Kitchen Admin" }] }),
  component: FinancePage,
});

function FinancePage() {
  const [period, setPeriod] = useState<"all" | "day" | "month" | "year">("all");
  const [dateValue, setDateValue] = useState(format(new Date(), "yyyy-MM-dd"));
  const [monthValue, setMonthValue] = useState(format(new Date(), "yyyy-MM"));
  const [yearValue, setYearValue] = useState(format(new Date(), "yyyy"));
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

  const getQueryDate = () => {
    if (period === "day") return dateValue;
    if (period === "month") return monthValue;
    if (period === "year") return yearValue;
    return "";
  };

  const financeQ = useQuery({
    queryKey: ["reports", "finance", period, getQueryDate()],
    queryFn: () => reportsApi.getFinance({ period, date: getQueryDate() }),
    refetchInterval: 300_000, // 5 min
  });

  const data = financeQ.data;
  const COLORS = [1, 2, 3, 4, 5].map((series) => `var(--module-series-${series})`);
  const PRIMARY_COLOR = COLORS[0];

  return (
    <ModulePage
      title="Finance & Analytics"
      description="Review collections by period and export current outstanding dues."
      actions={
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 w-full sm:w-auto">
          <Button
            variant="outline"
            onClick={handleExportDuesPDF}
            disabled={exportingPdf}
            className="h-9 gap-1.5 shadow-sm cursor-pointer w-full sm:w-auto justify-center"
          >
            {exportingPdf ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileText className="h-4 w-4 text-destructive" />
            )}
            <span>Export Dues PDF</span>
          </Button>

          <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-2 shadow-sm w-full sm:w-auto justify-between sm:justify-start">
            <div role="group" aria-label="Collection period" className="module-period">
              {(["all", "day", "month", "year"] as const).map((option) => (
                <button
                  type="button"
                  key={option}
                  aria-pressed={period === option}
                  onClick={() => setPeriod(option)}
                >
                  {option === "all" ? "All time" : option}
                </button>
              ))}
            </div>

            {period === "day" && (
              <Input
                type="date"
                className="h-9 w-40"
                aria-label="Finance report day"
                value={dateValue}
                onChange={(e) => setDateValue(e.target.value)}
              />
            )}
            {period === "month" && (
              <Input
                type="month"
                className="h-9 w-40"
                aria-label="Finance report month"
                value={monthValue}
                onChange={(e) => setMonthValue(e.target.value)}
              />
            )}
            {period === "year" && (
              <Input
                type="number"
                min="2020"
                max="2100"
                className="h-9 w-24"
                aria-label="Finance report year"
                value={yearValue}
                onChange={(e) => setYearValue(e.target.value)}
              />
            )}
          </div>
        </div>
      }
    >
      <ModuleRead query={financeQ} label="Financial report">
        {data && (
          <>
            <div className="module-metrics">
              <StatCard
                icon={IndianRupee}
                label="Total Revenue"
                value={formatINR(data.summary.total_revenue || 0)}
                accent="success"
              />
              <StatCard
                icon={Wallet}
                label="Outstanding dues"
                hint="Current balance across all dates"
                value={formatINR(data.summary.total_dues || 0)}
                accent="destructive"
              />
              <StatCard
                icon={Repeat}
                label="Total Renewals"
                value={data.summary.total_renewals || 0}
                accent="primary"
              />
              <StatCard
                icon={TrendingUp}
                label="Transactions"
                value={data.summary.tx_count}
                accent={undefined}
              />
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              {data.renewals_trend && data.renewals_trend.length > 0 && (
                <Card className="p-5 lg:col-span-2 border-primary/20 bg-primary/5 shadow-sm">
                  <div className="mb-6 flex items-center justify-between">
                    <h3 className="font-display text-lg font-bold text-primary">Renewal Trend</h3>
                    <Activity className="h-4 w-4 text-primary" />
                  </div>
                  {data.renewals_trend.length > 0 && (
                    <div className="h-72">
                      <ResponsiveContainer
                        initialDimension={{ width: 0, height: 288 }}
                        minWidth={0}
                        minHeight={0}
                      >
                        <AreaChart accessibilityLayer data={data.renewals_trend}>
                          <defs>
                            <linearGradient id="colorRenewals" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor={PRIMARY_COLOR} stopOpacity={0.8} />
                              <stop offset="95%" stopColor={PRIMARY_COLOR} stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <XAxis dataKey="period_label" stroke="currentColor" fontSize={11} />
                          <YAxis stroke="currentColor" fontSize={11} />
                          <Tooltip
                            {...chartTooltipProps}
                            labelStyle={{
                              color: "var(--foreground)",
                              fontWeight: "bold",
                              marginBottom: 4,
                            }}
                            formatter={(v, name) => [
                              name === "renewals_revenue" ? formatINR(Number(v)) : v,
                              name === "renewals_count" ? "Renewals" : "Revenue",
                            ]}
                          />
                          <Area
                            isAnimationActive={false}
                            type="monotone"
                            dataKey="renewals_count"
                            stroke={PRIMARY_COLOR}
                            strokeWidth={3}
                            fillOpacity={1}
                            fill="url(#colorRenewals)"
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                  <ChartData
                    label="renewal counts"
                    columns={["Period", "Renewals"]}
                    rows={data.renewals_trend.map((row) => [row.period_label, row.renewals_count])}
                  />
                </Card>
              )}

              <Card className="p-5">
                <div className="mb-6 flex items-center justify-between">
                  <h3 className="font-display text-lg font-bold">Monthly Revenue Trend</h3>
                  <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
                </div>
                {data.monthly.length > 0 && (
                  <div className="h-72">
                    <ResponsiveContainer
                      initialDimension={{ width: 0, height: 288 }}
                      minWidth={0}
                      minHeight={0}
                    >
                      <BarChart accessibilityLayer data={data.monthly}>
                        <XAxis dataKey="month" stroke="currentColor" fontSize={11} />
                        <YAxis
                          stroke="currentColor"
                          fontSize={11}
                          tickFormatter={(v) => `₹${v / 1000}k`}
                        />
                        <Tooltip
                          {...chartTooltipProps}
                          cursor={{ fill: "var(--muted)", opacity: 0.2 }}
                          formatter={(v) => [formatINR(Number(v)), "Revenue"]}
                        />
                        <Bar
                          isAnimationActive={false}
                          dataKey="revenue"
                          fill={PRIMARY_COLOR}
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
                <ChartData
                  label="monthly collections"
                  columns={["Month", "Collected"]}
                  rows={data.monthly.map((row) => [row.month, formatINR(row.revenue)])}
                />
              </Card>

              <Card className="p-5">
                <div className="mb-6 flex items-center justify-between">
                  <h3 className="font-display text-lg font-bold">Payment Methods</h3>
                  <PieChartIcon className="h-4 w-4 text-muted-foreground" />
                </div>
                {data.methods.length > 0 && (
                  <div className="h-72">
                    <ResponsiveContainer
                      initialDimension={{ width: 0, height: 288 }}
                      minWidth={0}
                      minHeight={0}
                    >
                      <PieChart accessibilityLayer>
                        <Pie
                          isAnimationActive={false}
                          data={data.methods}
                          innerRadius={60}
                          outerRadius={80}
                          paddingAngle={5}
                          dataKey="value"
                        >
                          {data.methods.map((_, i) => (
                            <Cell key={i} fill={COLORS[i % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip
                          {...chartTooltipProps}
                          formatter={(v) => [formatINR(Number(v)), "Total"]}
                        />
                        <Legend verticalAlign="bottom" height={36} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
                <ChartData
                  label="payment method totals"
                  columns={["Method", "Amount"]}
                  rows={data.methods.map((row) => [row.name, formatINR(row.value)])}
                />
              </Card>

              <Card className="p-5 lg:col-span-2">
                <div className="mb-6 flex items-center justify-between">
                  <h3 className="font-display text-lg font-bold">Revenue by Subscription Plan</h3>
                </div>
                {data.plans.length > 0 && (
                  <div className="h-64">
                    <ResponsiveContainer
                      initialDimension={{ width: 0, height: 256 }}
                      minWidth={0}
                      minHeight={0}
                    >
                      <BarChart
                        accessibilityLayer
                        data={data.plans}
                        layout="vertical"
                        margin={{ left: 0 }}
                      >
                        <XAxis type="number" hide />
                        <YAxis
                          dataKey="name"
                          type="category"
                          stroke="currentColor"
                          fontSize={11}
                          width={100}
                        />
                        <Tooltip
                          {...chartTooltipProps}
                          content={(props) => {
                            const { active, payload } = props;
                            if (active && payload && payload.length) {
                              const d = payload[0].payload;
                              return (
                                <div className="rounded-lg border bg-popover p-2 shadow-md">
                                  <div className="text-sm font-bold">{d.name}</div>
                                  <div className="mt-1 text-xs text-success">
                                    Revenue: {formatINR(d.value)}
                                  </div>
                                  <div className="text-xs text-primary">
                                    {d.name === "Guest Pass" ? "Guest passes" : "Active members"}:{" "}
                                    {d.members || 0}
                                  </div>
                                </div>
                              );
                            }
                            return null;
                          }}
                        />
                        <Bar isAnimationActive={false} dataKey="value" radius={[0, 4, 4, 0]}>
                          {data.plans.map((_, i) => (
                            <Cell key={i} fill={COLORS[(i + 1) % COLORS.length]} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
                <ChartData
                  label="plan totals"
                  columns={["Plan", "Amount"]}
                  rows={data.plans.map((row) => [row.name, formatINR(row.value)])}
                />
              </Card>
            </div>
          </>
        )}
      </ModuleRead>
    </ModulePage>
  );
}
