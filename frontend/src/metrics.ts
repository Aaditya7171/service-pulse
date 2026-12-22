import type { UsageResponse, UsageRow } from "../../shared/types"

export const metrics = {
  rate: "Error rate",
  requests: "Requests",
  errors: "Errors",
  latency: "P95 latency",
}
export type Metric = keyof typeof metrics
export type Value = number | null

export const dayBefore = (date: string, count = 1) =>
  new Date(Date.parse(date) - count * 86400000).toISOString().slice(0, 10)

export function prettyDate(date: string, year = false) {
  return new Date(date).toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: year ? "numeric" : undefined,
  })
}

export function format(value: Value, metric: Metric) {
  if (value === null) return "N/A"
  if (metric === "rate") return value.toFixed(2) + "%"
  return value.toLocaleString("en-US") + (metric === "latency" ? " ms" : "")
}

function sum(rows: UsageRow[], field: "requests" | "errors") {
  const values = rows.map((row) => row[field]).filter((value) => value !== null)
  return values.length ? values.reduce((a, b) => a + b, 0) : null
}

// Only pair measurements from the same records when calculating a rate.
export function errorRate(rows: UsageRow[]) {
  const paired = rows.filter((row) => row.requests !== null && row.errors !== null)
  const requests = sum(paired, "requests")
  return requests ? (100 * sum(paired, "errors")!) / requests : null
}

export function daily(rows: UsageRow[], dates: string[], serviceCount = 1) {
  return dates.map((date) => {
    const day = rows.filter((row) => row.date === date)
    const count = new Set(day.map((row) => row.service)).size
    const incomplete = count !== serviceCount
    return {
      date,
      count,
      serviceCount,
      requests: sum(day, "requests"),
      errors: sum(day, "errors"),
      rate: errorRate(day),
      latency: day.length === 1 ? day[0].p95_ms : null,
      partial: {
        requests: incomplete || day.some((row) => row.requests === null),
        errors: incomplete || day.some((row) => row.errors === null),
        rate: incomplete || day.some((row) => row.errors === null || row.requests === null),
        latency: incomplete || day.length !== 1 || day[0].p95_ms === null,
      },
    }
  })
}
export type Day = ReturnType<typeof daily>[number]

export function weekChange(rows: UsageRow[], end: string) {
  function week(last: string) {
    const days = rows.filter((row) => row.date >= dayBefore(last, 6) && row.date <= last)
    if (
      new Set(days.map((row) => row.date)).size !== 7 ||
      days.some((row) => row.requests === null || row.errors === null)
    )
      return null
    return errorRate(days)
  }
  const recent = week(end)
  const previous = week(dayBefore(end, 7))
  if (recent === null || previous === null) return null
  return { recent, previous, change: recent - previous }
}

export function calendar({ data, quality }: UsageResponse) {
  const missing = quality.issues.filter((issue) => issue.kind === "missing-service-day")
  const all = [...data, ...missing]
  const services = [...new Set(all.map((row) => row.service))].sort()
  const dates = [...new Set(all.map((row) => row.date))].sort()
  return { services, dates }
}

export function summarize(data: UsageRow[], dates: string[], service: string) {
  const rows = data.filter((row) => row.service === service)
  const series = daily(rows, dates)
  return {
    service,
    region: [...new Set(rows.map((row) => row.region))].join(", ") || "N/A",
    series,
    latest: series.at(-1)!,
    weekly: weekChange(rows, dates.at(-1)!),
  }
}
export type Summary = ReturnType<typeof summarize>

export function difference(metric: Metric, today: Day, yesterday: Day) {
  const current = today[metric],
    previous = yesterday[metric]
  if (current === null || previous === null || today.partial[metric] || yesterday.partial[metric])
    return null
  if (metric === "rate") return current - previous
  return previous ? (current / previous - 1) * 100 : null
}
