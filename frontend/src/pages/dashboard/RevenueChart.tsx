import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Month } from "../../api/types";
import { formatMoney, formatMoneyAxis } from "../../lib/money";
import { useTokens } from "../../lib/useTokens";
import { chartPoints, highestIndex, monthRange, type ChartPoint } from "./chartData";
import { ChartTable, NO_WINS, useChartView } from "./ChartTable";
import { ChartTooltip } from "./ChartTooltip";
import styles from "./Dashboard.module.css";

/** Revenue won by month, inside the Midnight panel (DASH-2). */
export function RevenueChart({ months }: { months: Month[] }) {
  const tokens = useTokens();
  const { asTable, toggle } = useChartView();
  const points = chartPoints(months);
  const total = months.reduce((sum, m) => sum + m.revenue_cents, 0);
  const highest = highestIndex(points, "revenue_cents");
  const empty = highest < 0;
  const current = points[points.length - 1];

  return (
    <section className={styles.revenue} aria-labelledby="revenue-title">
      <header className={styles.chartHeader}>
        <div>
          <h2 id="revenue-title" className={styles.revenueTitle}>
            Revenue won
          </h2>
          <p className={styles.revenueTotal}>
            <b className="mono">{formatMoney(total)}</b> won {monthRange(months)}
          </p>
        </div>
        <div className={styles.chartActions}>
          <span className={styles.legend}>
            <span className={styles.legendLine} aria-hidden />
            Revenue won
          </span>
          {toggle}
        </div>
      </header>
      {asTable ? (
        <div className={`${styles.revenueTable} light-surface`}>
          <ChartTable months={months} caption="Revenue won and deals won by month" />
        </div>
      ) : (
        <div className={styles.chartArea}>
          <ResponsiveContainer
            width="100%"
            height={260}
            initialDimension={{ width: 1200, height: 260 }}
          >
            <ComposedChart
              data={points}
              margin={{ top: 28, right: 16, bottom: 0, left: 0 }}
              title="Revenue won by month"
            >
              <defs>
                <linearGradient id="revenue-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={tokens["sea-green"]} stopOpacity={0.3} />
                  <stop offset="100%" stopColor={tokens["sea-green"]} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke={tokens["mist-14"]} />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                interval={0}
                tick={(props) => (
                  <text
                    x={Number(props.x)}
                    y={Number(props.y) + 14}
                    textAnchor="middle"
                    fontSize={12}
                    fill={props.index === points.length - 1 ? tokens.white : tokens["sea-mist"]}
                    fontWeight={props.index === points.length - 1 ? 600 : 400}
                  >
                    {props.payload.value}
                  </text>
                )}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                width={56}
                domain={empty ? [0, 10_000_000] : [0, "auto"]}
                tickFormatter={formatMoneyAxis}
                tick={{
                  fill: tokens["sea-mist"],
                  fontSize: 12,
                  fontFamily: "JetBrains Mono, monospace",
                }}
              />
              <Tooltip
                content={<ChartTooltip onMidnight />}
                cursor={{ stroke: tokens["mist-14"], strokeWidth: 2 }}
                isAnimationActive={false}
              />
              {current && (
                <ReferenceLine
                  x={current.label}
                  stroke={tokens["sea-green"]}
                  strokeDasharray="2 4"
                  strokeOpacity={0.7}
                />
              )}
              <Area
                dataKey="revenue_cents"
                stroke="none"
                fill="url(#revenue-fill)"
                isAnimationActive={false}
              />
              <Line
                dataKey="revenue_cents"
                name="Revenue won"
                stroke={tokens["sea-green"]}
                strokeWidth={3}
                strokeLinejoin="round"
                strokeLinecap="round"
                isAnimationActive={false}
                dot={(props: {
                  cx?: number;
                  cy?: number;
                  index?: number;
                  payload?: ChartPoint;
                }) => (
                  <RevenueDot
                    key={`dot-${props.index}`}
                    {...props}
                    highest={props.index === highest}
                    edge={
                      props.index === 0
                        ? "start"
                        : props.index === points.length - 1
                          ? "end"
                          : "middle"
                    }
                    tokens={tokens}
                  />
                )}
                activeDot={{
                  r: 7,
                  fill: tokens["sea-green"],
                  stroke: tokens.white,
                  strokeWidth: 2,
                }}
              />
            </ComposedChart>
          </ResponsiveContainer>
          {empty && <p className={styles.chartEmpty}>{NO_WINS}</p>}
        </div>
      )}
    </section>
  );
}

/** Midnight points ringed in Sea Green; this month solid; the highest month labelled. */
function RevenueDot({
  cx,
  cy,
  payload,
  highest,
  edge,
  tokens,
}: {
  cx?: number;
  cy?: number;
  payload?: ChartPoint;
  highest: boolean;
  /** At either end, the label lines up with the point so it isn't cut off. */
  edge: "start" | "middle" | "end";
  tokens: Record<string, string>;
}) {
  if (cx === undefined || cy === undefined || !payload) return null;
  return (
    <g>
      {payload.current ? (
        <circle
          cx={cx}
          cy={cy}
          r={6}
          fill={tokens["sea-green"]}
          stroke={tokens.white}
          strokeWidth={2}
        />
      ) : (
        <circle
          cx={cx}
          cy={cy}
          r={5}
          fill={tokens.midnight}
          stroke={tokens["sea-green"]}
          strokeWidth={2.5}
        />
      )}
      {highest && (
        <text
          x={edge === "end" ? cx + 6 : edge === "start" ? cx - 6 : cx}
          y={cy - 14}
          textAnchor={edge}
          fill={tokens["sea-green"]}
          fontSize={12}
          fontWeight={600}
          fontFamily="JetBrains Mono, monospace"
        >
          {formatMoney(payload.revenue_cents)}
        </text>
      )}
    </g>
  );
}
