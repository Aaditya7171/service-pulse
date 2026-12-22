import { expect, it } from "vitest"
import { daily, dayBefore, difference, errorRate, summarize, weekChange } from "./metrics"

const row = {
  date: "2025-04-01",
  service: "api",
  region: "eu",
  requests: 100,
  errors: 1,
  p95_ms: 5,
  cost_usd: 2,
}

it("weights by requests and excludes unmatched readings only from the rate", () => {
  const rows = [row, { ...row, errors: null }, { ...row, requests: 900, errors: 19 }]
  expect(errorRate(rows)).toBe(2)
  const [day] = daily(rows, [row.date])
  expect(day.requests).toBe(1100)
  expect(day.latency).toBeNull()
  expect(day.partial.rate).toBe(true)
  expect(errorRate([{ ...row, requests: 0, errors: 0 }])).toBeNull()
})

it("keeps gaps and suppresses changes against partial days", () => {
  const [gap, partial] = daily([row], [dayBefore(row.date), row.date], 2)
  expect(gap.requests).toBeNull()
  expect(partial.count).toBe(1)
  expect(difference("requests", daily([row], [row.date])[0], partial)).toBeNull()
})

it("uses consecutive calendar weeks and rejects missing days even with multiple regions", () => {
  const rows = Array.from({ length: 14 }, (_, i) => ({
    ...row,
    date: dayBefore(row.date, i),
    errors: i < 7 ? 3 : 1,
  }))
  expect(weekChange(rows, row.date)).toEqual({ recent: 3, previous: 1, change: 2 })
  expect(weekChange([...rows.slice(1), rows[1]], row.date)).toBeNull()
  expect(weekChange([{ ...rows[0], errors: null }, ...rows.slice(1)], row.date)).toBeNull()
})

it("compares counts relatively and rates in percentage points", () => {
  const previous = daily([row], [row.date])[0]
  const today = daily([{ ...row, requests: 150, errors: 6 }], [row.date])[0]
  expect(difference("requests", today, previous)).toBe(50)
  expect(difference("rate", today, previous)).toBe(3)
  expect(difference("errors", today, { ...previous, errors: 0 })).toBeNull()
})

it("keeps excluded days on the chart and never substitutes an earlier day's readings", () => {
  const first = dayBefore(row.date)
  const result = summarize([{ ...row, date: first }], [first, row.date], row.service)
  expect(result.series[0].rate).toBe(1)
  expect(result.latest).toMatchObject({ date: row.date, requests: null, errors: null, rate: null })
})

it("anchors both comparison weeks to the selected end date even for a one-day chart", () => {
  const rows = Array.from({ length: 15 }, (_, i) => ({
    ...row,
    date: dayBefore(row.date, i),
    errors: i === 0 ? 90 : i <= 7 ? 2 : 1,
  }))
  const result = summarize(rows, [dayBefore(row.date)], row.service)
  expect(result.series).toHaveLength(1)
  expect(result.weekly).toEqual({ previous: 1, recent: 2, change: 1 })
})
