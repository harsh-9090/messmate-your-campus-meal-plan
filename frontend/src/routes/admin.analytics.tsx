import { ChartData } from "@/components/admin/ChartData";
import { ModulePage, ModuleRead } from "@/components/admin/ModulePage";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { reportsApi, usageApi } from "@/lib/messmate/api";
import { StatCard } from "@/components/messmate/StatCard";
import { Card } from "@/components/ui/card";
import { Users, CreditCard, AlertTriangle, IndianRupee, UtensilsCrossed } from "lucide-react";
import { formatINR, formatDate } from "@/lib/messmate/dateHelpers";
import {
  BarChart,
  Bar,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from "recharts";

export const Route = createFileRoute("/admin/analytics")({
  head: () => ({ meta: [{ title: "Analytics - Mom's Kitchen Admin" }] }),
  component: AdminAnalytics,
});

function AdminAnalytics() {
  const overviewQ = useQuery({
    queryKey: ["reports", "overview"],
    queryFn: () => reportsApi.overview(),
  });

  const summaryQ = useQuery({
    queryKey: ["usage", "summary"],
    queryFn: () => usageApi.summaryToday(),
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });

  const trendQ = useQuery({
    queryKey: ["reports", "daily-trend"],
    queryFn: () => reportsApi.getDailyTrend(7),
  });

  const overview = overviewQ.data ?? {
    totalMembers: 0,
    activePaid: 0,
    expired: 0,
    unpaidCount: 0,
    activeRevenue: 0,
    unpaidDues: 0,
    byPlan: [],
  };
  const summary = summaryQ.data ?? { Breakfast: 0, Lunch: 0, Dinner: 0, total: 0 };
  const trendData = trendQ.data ?? [];

  const planChart = overview.byPlan.map((p) => ({ name: p.planLabel, value: p.count }));
  return (
    <ModulePage
      title="Member Analytics"
      description="Review membership, plan value and daily meal consumption."
    >
      <ModuleRead label="Member statistics" query={overviewQ} />
      <ModuleRead label="Meals today" query={summaryQ} />
      <div className="space-y-4">
        <div className="module-metrics">
          <StatCard
            icon={Users}
            label="Total Members"
            value={overviewQ.data ? overview.totalMembers : "—"}
            accent="primary"
          />
          <StatCard
            icon={CreditCard}
            label="Active Plans"
            value={overviewQ.data ? overview.activePaid : "—"}
            accent="success"
          />
          <StatCard
            icon={AlertTriangle}
            label="Expired"
            value={overviewQ.data ? overview.expired : "—"}
            accent="destructive"
          />
          <StatCard
            icon={UtensilsCrossed}
            label="Meals Today"
            value={summaryQ.data ? summary.total : "—"}
            accent="primary"
            hint={
              summaryQ.data
                ? `${summary.Breakfast} breakfast · ${summary.Lunch} lunch · ${summary.Dinner} dinner`
                : undefined
            }
          />
          <StatCard
            icon={IndianRupee}
            label="Active paid plan value"
            value={overviewQ.data ? formatINR(overview.activeRevenue) : "—"}
            accent="success"
          />
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card className="p-5">
          <h3 className="mb-4 font-display text-lg font-bold">7-Day Meal Trend</h3>
          <ModuleRead query={trendQ} label="Meal trend">
            {trendData.some((row) => row.Breakfast || row.Lunch || row.Dinner) ? (
              <div className="h-72">
                <ResponsiveContainer width="99%" height="100%">
                  <BarChart data={trendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                    <XAxis
                      dataKey="date"
                      stroke="currentColor"
                      fontSize={11}
                      tickFormatter={(val) => formatDate(val).split(",")[0]}
                    />
                    <YAxis stroke="currentColor" fontSize={11} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        background: "var(--popover)",
                        border: "1px solid var(--border)",
                        borderRadius: 8,
                      }}
                      labelFormatter={(val) => formatDate(val)}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Bar
                      isAnimationActive={false}
                      dataKey="Breakfast"
                      fill="var(--module-series-2)"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      isAnimationActive={false}
                      dataKey="Lunch"
                      fill="var(--module-series-1)"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      isAnimationActive={false}
                      dataKey="Dinner"
                      fill="var(--module-series-3)"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                No meals recorded in the last seven days.
              </p>
            )}
            <ChartData
              label="daily meal counts"
              columns={["Date", "Breakfast", "Lunch", "Dinner"]}
              rows={trendData.map((row) => [
                formatDate(row.date),
                row.Breakfast,
                row.Lunch,
                row.Dinner,
              ])}
            />
          </ModuleRead>
        </Card>

        <Card className="p-5">
          <h3 className="mb-4 font-display text-lg font-bold">Members by Plan</h3>
          <ModuleRead query={overviewQ} label="Plan distribution">
            {planChart.length > 0 && (
              <div className="h-64">
                <ResponsiveContainer width="99%" height="100%">
                  <BarChart data={planChart}>
                    <XAxis dataKey="name" stroke="currentColor" fontSize={11} />
                    <YAxis stroke="currentColor" fontSize={11} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        background: "var(--popover)",
                        border: "1px solid var(--border)",
                        borderRadius: 8,
                      }}
                    />
                    <Bar
                      isAnimationActive={false}
                      dataKey="value"
                      name="Members"
                      fill="var(--module-series-1)"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
            <ChartData
              label="plan counts"
              columns={["Subscription plan", "Members"]}
              rows={planChart.map((row) => [row.name, row.value])}
            />
          </ModuleRead>
        </Card>
      </div>
    </ModulePage>
  );
}
