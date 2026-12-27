import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BarChart, Bar, CartesianGrid, XAxis, YAxis, ResponsiveContainer, Tooltip } from "recharts";
import { BarChart3 } from "lucide-react";
import { reportsApi } from "@/lib/messmate/api";
import { formatDate } from "@/lib/messmate/dateHelpers";
import { QueryStatus } from "./QueryStatus";

const meals = ["Breakfast", "Lunch", "Dinner"] as const;
const shortDate = (iso: string) => formatDate(iso).slice(0, 6);

export function MealTrend() {
  const [days, setDays] = useState(7);
  const query = useQuery({
    queryKey: days === 7 ? ["reports", "daily-trend"] : ["reports", "daily-trend", days],
    queryFn: () => reportsApi.getDailyTrend(days),
  });
  const rows = query.data;
  const hasMeals = rows?.some((row) => meals.some((meal) => row[meal] > 0));
  return (
    <section className="ov-panel ov-trend" aria-labelledby="trend-heading">
      <header className="ov-panel-head">
        <div>
          <h2 id="trend-heading">Meal consumption</h2>
          <p>Daily servings by meal</p>
        </div>
        <select
          aria-label="Meal consumption date range"
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
        >
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
        </select>
      </header>
      <QueryStatus query={query} label="Meal history" />
      {hasMeals && rows ? (
        <>
          <ul className="ov-legend" aria-label="Meal series">
            {meals.map((meal) => (
              <li key={meal}>
                <i style={{ background: `var(--ov-${meal})` }} />
                {meal}
              </li>
            ))}
          </ul>
          <div className="ov-chart">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart
                data={rows}
                accessibilityLayer
                title="Daily servings by meal"
                margin={{ top: 8, right: 12, bottom: 0, left: -16 }}
                barCategoryGap="28%"
              >
                <CartesianGrid stroke="var(--border)" vertical={false} strokeDasharray="3 4" />
                <XAxis
                  dataKey="date"
                  tickFormatter={shortDate}
                  tickLine={false}
                  axisLine={false}
                  tickMargin={10}
                  minTickGap={16}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                />
                <YAxis
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                />
                <Tooltip
                  labelFormatter={(value) => formatDate(String(value))}
                  cursor={{ fill: "var(--muted)" }}
                  contentStyle={{
                    background: "var(--popover)",
                    color: "var(--popover-foreground)",
                    border: "1px solid var(--border)",
                    borderRadius: 8,
                    fontSize: 13,
                  }}
                  itemStyle={{ color: "var(--foreground)" }}
                  isAnimationActive={false}
                />
                {meals.map((meal) => (
                  <Bar
                    key={meal}
                    name={meal}
                    stackId="meals"
                    dataKey={meal}
                    fill={`var(--ov-${meal})`}
                    maxBarSize={42}
                    isAnimationActive={false}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </>
      ) : (
        rows && (
          <div className="ov-chart-empty">
            <BarChart3 size={26} aria-hidden="true" />
            <p>No meals recorded in this period.</p>
          </div>
        )
      )}
      {rows && rows.length > 0 && (
        <details className="ov-data">
          <summary>View daily counts</summary>
          <table>
            <caption className="sr-only">Servings for the last {days} days</caption>
            <thead>
              <tr>
                <th scope="col">Date</th>
                {meals.map((m) => (
                  <th scope="col" key={m}>
                    {m}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.date}>
                  <th scope="row">{shortDate(row.date)}</th>
                  {meals.map((m) => (
                    <td key={m}>{row[m]}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </section>
  );
}
