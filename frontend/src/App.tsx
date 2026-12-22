import { lazy, Suspense, useEffect, useRef, useState } from "react"
import NumberFlow from "@number-flow/react"
import {
  Activity,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  CircleAlert,
  CircleHelp,
  Database,
  Percent,
  TriangleAlert,
} from "lucide-react"
import type { UsageResponse } from "../../shared/types"
import {
  calendar,
  daily,
  dayBefore,
  difference,
  format,
  metrics,
  prettyDate,
  summarize,
  type Day,
  type Metric,
  type Summary,
} from "./metrics"
import { Controls, controlsUrl, initialFilters, type Filters } from "./components/Filters"
import type { Panel } from "./components/Inspector"
import { Services } from "./components/Services"
import { Trend } from "./components/Trend"
import { Button } from "./components/ui/button"

const Inspector = lazy(() => import("./components/Inspector"))

function Snapshot({ today, previous }: { today: Day; previous: Day }) {
  const icons = { requests: Activity, errors: CircleAlert, rate: Percent }
  return (
    <div className="snapshot">
      {(["requests", "errors", "rate"] as const).map((metric) => {
        const Icon = icons[metric]
        const value = today[metric],
          change = difference(metric, today, previous)
        const Arrow = change && change < 0 ? ArrowDownRight : ArrowUpRight
        const tone = !change || metric === "requests" ? "" : change > 0 ? "bad" : "good"
        return (
          <div key={metric}>
            <div className="kpi-label">
              <Icon />
              {metric === "rate" ? metrics.rate : "Total " + metric}
            </div>
            <div className="figures">
              {value === null ? (
                "N/A"
              ) : (
                <>
                  <span className="sr-only">{format(value, metric)}</span>
                  <NumberFlow
                    aria-hidden="true"
                    value={value}
                    locales="en-US"
                    respectMotionPreference
                    spinTiming={{ duration: 300, easing: "ease-out" }}
                    transformTiming={{ duration: 220, easing: "ease-out" }}
                    format={metric === "rate" ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : {}}
                    suffix={metric === "rate" ? "%" : ""}
                  />
                </>
              )}
              {change !== null ? (
                <span className={"delta " + tone}>
                  {change !== 0 && <Arrow aria-label={change < 0 ? "Decrease" : "Increase"} />}
                  {change !== 0 && Math.abs(change) < (metric === "rate" ? 0.01 : 0.1)
                    ? metric === "rate"
                      ? "<0.01"
                      : "<0.1"
                    : Math.abs(change).toFixed(metric === "rate" ? 2 : 1)}
                  {metric === "rate" ? " pp" : "%"}
                </span>
              ) : (
                <span className="unavailable">
                  {today.partial[metric] && value !== null ? "Partial" : "No comparison"}
                </span>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function Insight({ rows, inspect }: { rows: Summary[]; inspect: (name: string) => void }) {
  const item = rows
    .filter((row) => row.weekly && row.weekly.change > 0)
    .sort((a, b) => b.weekly!.change - a.weekly!.change)[0]
  if (!item?.weekly) return null
  const { previous, recent } = item.weekly
  if (format(previous, "rate") === format(recent, "rate")) return null
  return (
    <button className="insight" onClick={() => inspect(item.service)}>
      <TriangleAlert />
      <span>
        Error rate for <code>{item.service}</code> rose from <b>{format(previous, "rate")}</b> to{" "}
        <b>{format(recent, "rate")}</b> week over week.
      </span>
      <span className="inspect">
        <span>Inspect service</span>
        <ArrowRight />
      </span>
    </button>
  )
}

function Brand() {
  return (
    <div className="brand">
      <svg aria-hidden="true" width="30" height="30" viewBox="0 0 32 32">
        <rect width="32" height="32" rx="8" fill="var(--blue)" />
        <path
          d="M5 17h5l3.7-10L18 25l3.6-12 2 4H27"
          stroke="white"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </svg>
      ServicePulse
    </div>
  )
}

function Dashboard({ response }: { response: UsageResponse }) {
  const { services, dates } = calendar(response)
  const { data, quality } = response
  const [filters, setFilters] = useState(() => initialFilters(services, dates))
  const [metric, setMetric] = useState<Metric>("rate")
  const [panel, setPanel] = useState<Panel | null>(null)
  const source = useRef<HTMLElement | null>(null)
  function show(next: Panel) {
    source.current = document.activeElement as HTMLElement
    setPanel(next)
  }
  function close() {
    setPanel(null)
  }
  function update(next: Filters) {
    if (!next.service && metric === "latency") setMetric("rate")
    setFilters(next)
    history.replaceState(null, "", controlsUrl(next, dates))
  }
  const { service, start, end } = filters
  const range = dates.filter((d) => d >= start && d <= end)
  const visible = service ? [service] : services
  const rows = visible.map((name) => summarize(data, range, name))
  const filtered = service ? data.filter((r) => r.service === service) : data
  const series = daily(filtered, range, visible.length)
  const previous = daily(filtered, [dayBefore(end)], visible.length)[0]
  const today = series.at(-1)!
  const inspect = (service: string) => show({ type: "service", service })
  const hasPrevious = previous.count > 0
  return (
    <>
      <header className="mast">
        <div className="wrap">
          <Brand />
          <div className="tools">
            <button className="quality" onClick={() => show({ type: "quality" })}>
              <Database />
              Data quality{" "}
              <span>
                {quality.availableServiceDays}/{quality.expectedServiceDays}
              </span>
              <ChevronRight />
            </button>
            <button
              className="help"
              aria-label="Metric guide"
              title="Metric guide"
              onClick={() => show({ type: "guide" })}
            >
              <CircleHelp />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap dashboard">
        <div className="heading">
          <div>
            <h1>Service overview</h1>
            <p>
              {prettyDate(end, true)}
              {hasPrevious && today.count > 0 && (
                <>
                  {" "}
                  <span>·</span> vs {prettyDate(previous.date)}
                </>
              )}
            </p>
          </div>
          <Controls {...{ filters, dates, services, update }} />
        </div>
        <Insight rows={rows} inspect={inspect} />
        <section className="panel" aria-label="Performance overview">
          <Snapshot today={today} previous={previous} />
          <Trend series={series} single={!!service} metric={metric} setMetric={setMetric} />
        </section>
        {!today.count && (
          <p className="notice">
            No readings on {prettyDate(end)}. Select a different end date to view daily metrics.
          </p>
        )}
        <Services key={service} rows={rows} inspect={inspect} />
      </main>
      <Suspense fallback={null}>
        <Inspector
          {...{ panel, close, rows, quality }}
          returnFocus={source}
          focus={(name) => {
            source.current = document.querySelector("select")
            update({ ...filters, service: name })
            close()
            window.scrollTo(0, 0)
          }}
        />
      </Suspense>
    </>
  )
}

export default function App() {
  const [response, setResponse] = useState<UsageResponse>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    fetch("/api/usage", { signal: controller.signal })
      .then(async (result) => {
        if (!result.ok) throw new Error()
        const payload = await result.json()
        if (!Array.isArray(payload?.data) || !payload?.quality) throw new Error()
        setResponse(payload)
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true)
      })
    return () => controller.abort()
  }, [attempt])
  if (response?.data.length) return <Dashboard response={response} />
  return (
    <>
      <header className="mast">
        <div className="wrap">
          <Brand />
        </div>
      </header>
      <main className="wrap dashboard">
        {failed || response ? (
          <div className="panel feedback" role="alert">
            {failed ? <CircleAlert /> : <Database />}
            <h2>{failed ? "Couldn’t load service data" : "No usage records"}</h2>
            <p>
              {failed
                ? "Check that the API is running and try again."
                : "The API returned no usable service readings."}
            </p>
            <Button
              onClick={() => {
                setResponse(undefined)
                setFailed(false)
                setAttempt(attempt + 1)
              }}
            >
              Try again
            </Button>
          </div>
        ) : (
          <div role="status" className="loading">
            <span className="sr-only">Loading service data</span>
            <div />
            <div />
            <div />
          </div>
        )}
      </main>
    </>
  )
}
