import { lazy, Suspense } from "react"
import { metrics, type Day, type Metric } from "../metrics"

const Chart = lazy(() => import("./Chart"))

export function Trend({
  series,
  single,
  metric,
  setMetric,
}: {
  series: Day[]
  single: boolean
  metric: Metric
  setMetric: (metric: Metric) => void
}) {
  const options = (Object.keys(metrics) as Metric[]).filter((m) => single || m !== "latency")
  const partial = series.filter((d) => d.partial[metric] && d[metric] !== null).length
  const missing = series.filter((d) => d[metric] === null).length
  return (
    <section className="trend">
      <div className="trend-head">
        <div className="flex items-center gap-3">
          <h2>Daily {metric === "latency" ? "P95 latency" : metrics[metric].toLowerCase()}</h2>
          {partial > 0 && (
            <span className="partial">
              <i />
              {partial} partial {partial === 1 ? "day" : "days"}
            </span>
          )}
          {missing > 0 && <span className="partial">{missing} missing</span>}
        </div>
        <div className="segment" role="group" aria-label="Chart metric">
          <span
            aria-hidden
            className="selected"
            style={{
              width: `calc((100% - 6px) / ${options.length})`,
              transform: `translateX(${options.indexOf(metric) * 100}%)`,
            }}
          />
          {options.map((m) => (
            <button key={m} aria-pressed={m === metric} onClick={() => setMetric(m)}>
              {metrics[m]}
            </button>
          ))}
        </div>
      </div>
      <Suspense
        fallback={
          <div className="plot" role="status">
            Loading chart...
          </div>
        }
      >
        <Chart series={series} metric={metric} />
      </Suspense>
    </section>
  )
}

export function Sparkline({ series, max }: { series: Day[]; max: number }) {
  const points = series.map(({ rate }, i) =>
    rate === null
      ? null
      : [series.length === 1 ? 54 : (i * 106) / (series.length - 1) + 1, 26 - (rate * 23) / (max || 1)],
  )
  return (
    <svg viewBox="0 0 108 29" className="spark" aria-label="Daily error rate" role="img">
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
        d={points.map((p, i) => (p ? (points[i - 1] ? "L" : "M") + p.join(" ") : "")).join(" ")}
      />
      {points.map(
        (p, i) =>
          p &&
          !points[i - 1] &&
          !points[i + 1] && <circle key={i} cx={p[0]} cy={p[1]} r="2" fill="currentColor" />,
      )}
    </svg>
  )
}
