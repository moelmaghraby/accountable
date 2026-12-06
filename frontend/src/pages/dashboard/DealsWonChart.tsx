import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Month } from "../../api/types";
import { Panel } from "../../components/Panel";
import { monthLong } from "../../lib/dates";
import { useTokens } from "../../lib/useTokens";
import { chartPoints, highestIndex } from "./chartData";
import { ChartTable, NO_WINS, useChartView } from "./ChartTable";
import { ChartTooltip } from "./ChartTooltip";
import styles from "./Dashboard.module.css";

/** Deals won by month, as bars (DASH-2). */
export function DealsWonChart({ months }: { months: Month[] }) {
  const tokens = useTokens();
  const { asTable, toggle } = useChartView();
  const points = chartPoints(months);
  const total = months.reduce((sum, m) => sum + m.deals_won, 0);
  const empty = highestIndex(points, "deals_won") < 0;
  const since = months.length ? monthLong(months[0].month).split(" ")[0] : "";

  return (
    <Panel title="Deals won by month" actions={toggle}>
      <p className={styles.bigFigure}>
        <b className="mono">{total}</b> {total === 1 ? "deal" : "deals"} won since {since}
      </p>
      {asTable ? (
        <ChartTable months={months} caption="Deals won and revenue won by month" />
      ) : (
        <div className={styles.chartArea}>
          <ResponsiveContainer
            width="100%"
            height={200}
            initialDimension={{ width: 400, height: 200 }}
          >
            <BarChart
              data={points}
              margin={{ top: 8, right: 0, bottom: 0, left: 0 }}
              title="Deals won by month"
            >
              <CartesianGrid vertical={false} stroke={tokens.line} />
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
                    fontSize={11}
                    fill={props.index === points.length - 1 ? tokens.ink : tokens["ink-muted"]}
                    fontWeight={props.index === points.length - 1 ? 600 : 400}
                  >
                    {String(props.payload.value).slice(0, 1)}
                    <title>{String(props.payload.value)}</title>
                  </text>
                )}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                width={28}
                allowDecimals={false}
                domain={empty ? [0, 4] : [0, "auto"]}
                tick={{
                  fill: tokens["ink-muted"],
                  fontSize: 12,
                  fontFamily: "JetBrains Mono, monospace",
                }}
              />
              <Tooltip
                content={<ChartTooltip />}
                cursor={{ fill: tokens.page }}
                isAnimationActive={false}
              />
              <Bar
                dataKey="deals_won"
                name="Deals won"
                fill={tokens["sea-green-mark"]}
                radius={[4, 4, 0, 0]}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
          {empty && <p className={`${styles.chartEmpty} ${styles.chartEmptyLight}`}>{NO_WINS}</p>}
        </div>
      )}
    </Panel>
  );
}
