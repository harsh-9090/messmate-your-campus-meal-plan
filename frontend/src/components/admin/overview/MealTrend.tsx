import { lazy, Suspense, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MEALS as meals } from "@/lib/messmate/constants";
import { Skeleton } from "@/components/ui/skeleton";
import { BarChart3 } from "lucide-react";
import { reportsApi } from "@/lib/messmate/api";
import { formatDate } from "@/lib/messmate/dateHelpers";
import { QueryStatus } from "./QueryStatus";

const MealTrendChart = lazy(() => import("./MealTrendChart"));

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
            <Suspense
              fallback={
                <Skeleton className="h-full bg-muted" aria-label="Loading chart" role="status" />
              }
            >
              <MealTrendChart rows={rows} />
            </Suspense>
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
                  <th scope="row">{formatDate(row.date)}</th>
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
