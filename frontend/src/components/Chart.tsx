import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { format, metrics, prettyDate, type Day, type Metric } from "../metrics"

function axis(value: number, metric: Metric) {
  if (metric === "rate") return Number(value.toFixed(3)) + "%"
  if (metric === "latency") return value + " ms"
  return value.toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 2 })
}

function Details({ day, metric }: { day: Day; metric: Metric }) {
  return (
    <div className="chart-tip">
      <strong>{prettyDate(day.date, true)}</strong>
      <div>
        {metrics[metric]} <b>{format(day[metric], metric)}</b>
      </div>
      {metric === "rate" && (
        <span>
          {format(day.errors, "errors")} errors · {format(day.requests, "requests")} requests
        </span>
      )}
      {day.partial[metric] && (
        <p>
          {day[metric] === null ? "Unavailable" : "Partial data"} · {day.count}/{day.serviceCount} services
        </p>
      )}
    </div>
  )
}

export default function Chart({
  series,
  metric,
  small = false,
}: {
  series: Day[]
  metric: Metric
  small?: boolean
}) {
  const values = series.filter((d) => d[metric] !== null)
  if (!values.length)
    return <p className="chart-empty">No {metrics[metric].toLowerCase()} readings in this period.</p>
  const ticks = series.filter((_, i) => i % Math.max(1, Math.ceil((series.length - 1) / 9)) === 0)
  if (ticks.at(-1) !== series.at(-1)) ticks.push(series.at(-1)!)
  return (
    <div className={small ? "plot small" : "plot"}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <AreaChart
          data={series}
          margin={{ top: 10, right: 23, left: 0, bottom: 1 }}
          aria-label={metrics[metric] + " by date. Use arrow keys for readings."}
        >
          <CartesianGrid vertical={false} stroke="#dce2ec" strokeDasharray="3 4" />
          <XAxis
            dataKey="date"
            axisLine={false}
            tickLine={false}
            tickMargin={10}
            height={30}
            ticks={ticks.map((d) => d.date)}
            tickFormatter={(date) => prettyDate(date)}
            minTickGap={21}
            interval="preserveStartEnd"
            padding={{ left: 4, right: 2 }}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tickMargin={8}
            tickCount={5}
            width={metric === "latency" ? 76 : 60}
            tickFormatter={(value) => axis(value, metric)}
            allowDecimals={metric === "rate"}
          />
          <Tooltip
            filterNull={false}
            isAnimationActive={false}
            cursor={{ stroke: "#7796d7", strokeDasharray: "4 3" }}
            content={({ active, label }) => {
              const day = series.find((d) => d.date === label)
              return active && day ? <Details day={day} metric={metric} /> : null
            }}
          />
          <Area
            type="linear"
            dataKey={metric}
            stroke="var(--blue)"
            strokeWidth={2.4}
            fill="var(--blue)"
            fillOpacity={0.065}
            isAnimationActive={false}
            connectNulls={false}
            activeDot={{ r: 5, strokeWidth: 2, stroke: "white" }}
            dot={({ cx, cy, index, payload }) => {
              const partial = payload.partial[metric]
              const isolated = series[index - 1]?.[metric] == null && series[index + 1]?.[metric] == null
              if (payload[metric] === null || (!partial && !isolated && index !== series.length - 1))
                return <g key={index} />
              return (
                <circle
                  key={index}
                  cx={cx}
                  cy={cy}
                  r={4.3}
                  strokeWidth={2}
                  fill={partial ? "white" : "var(--blue)"}
                  stroke={partial ? "#bc650c" : "white"}
                />
              )
            }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
