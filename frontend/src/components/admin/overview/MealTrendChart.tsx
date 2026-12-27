import { memo } from "react";
import type { reportsApi } from "@/lib/messmate/api";
import { MEALS } from "@/lib/messmate/constants";
import { formatDate } from "@/lib/messmate/dateHelpers";
import { BarChart, Bar, CartesianGrid, XAxis, YAxis, ResponsiveContainer, Tooltip } from "recharts";
import { chartTooltipProps } from "../chartTooltip";
const shortDate = (iso: string) => formatDate(iso).slice(0, 6);

type TrendRows = Awaited<ReturnType<typeof reportsApi.getDailyTrend>>;

export default memo(function MealTrendChart({ rows }: { rows: TrendRows }) {
  return (
    <ResponsiveContainer
      initialDimension={{ width: 0, height: 192 }}
      width="100%"
      height="100%"
      minWidth={0}
    >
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
        <Tooltip labelFormatter={(value) => formatDate(String(value))} {...chartTooltipProps} />
        {MEALS.map((meal) => (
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
  );
});
