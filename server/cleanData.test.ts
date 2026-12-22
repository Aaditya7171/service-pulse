import { describe, expect, it } from "vitest"
import type { UsageRow } from "../shared/types.ts"
import { cleanData } from "./cleanData.ts"

const sample: UsageRow = {
  date: "2024-02-28", service: "Mail", region: "west",
  requests: 100, errors: 4, p95_ms: 90, cost_usd: 1.25,
}
const next = { ...sample, date: "2024-02-29" }

describe("cleanData", () => {
  it("drops exact duplicates even if the field order differs", () => {
    const { date, ...rest } = sample
    const { data, quality } = cleanData([sample, { ...rest, date }])
    expect(data).toEqual([sample])
    expect(quality.duplicatesRemoved).toBe(1)
  })

  it("prefers the spelling used on more dates without inspecting traffic or latency", () => {
    const other = { ...next, service: "MAIL", requests: 9000, p95_ms: 1 }
    const { data, quality } = cleanData([other, other, other, next, sample])
    expect(data).toEqual([sample, next])
    expect(quality.issues).toContainEqual(expect.objectContaining({
      kind: "conflict", excluded: ["MAIL"], retained: "Mail",
    }))
  })

  it("normalizes spelling on an unambiguous day without dropping it", () => {
    const third = { ...sample, date: "2024-03-01" }
    const { data } = cleanData([sample, { ...next, service: " mail " }, third])
    expect(data).toEqual([sample, next, third])
  })

  it.each(["mail", "Mail"])("excludes unresolved conflicts with variant %s", service => {
    const { data, quality } = cleanData([sample, { ...sample, service, requests: 50 }])
    expect(data).toEqual([])
    expect(quality.ambiguousRecordsExcluded).toBe(2)
    expect(quality.missingServiceDays).toBe(1)
    expect(quality.issues).toContainEqual(expect.objectContaining({ kind: "conflict", retained: null }))
  })

  it("keeps distinct regions and counts a service-day only once", () => {
    const { data, quality } = cleanData([sample, { ...sample, region: "east" }])
    expect(data.map(row => row.region)).toEqual(["east", "west"])
    expect(quality.availableServiceDays).toBe(1)
    expect(quality.missingServiceDays).toBe(0)
  })

  it("keeps valid fields and reports excluded values without changing the input", () => {
    const input = Object.freeze({ ...sample, p95_ms: null, cost_usd: -5 })
    const { data, quality } = cleanData(Object.freeze([input]))
    expect(data).toEqual([{ ...sample, p95_ms: null, cost_usd: null }])
    expect(quality).toMatchObject({ missingLatencyValues: 1, negativeCosts: 1 })
    expect(quality.issues).toContainEqual(expect.objectContaining({
      kind: "measurement", field: "cost_usd", value: -5,
    }))
  })

  it("distinguishes zero measurements from invalid counts", () => {
    const zero = { ...sample, requests: 0, errors: 0, cost_usd: 0 }
    const { data } = cleanData([zero, { ...next, errors: 101 }])
    expect(data).toEqual([zero, { ...next, errors: null }])
  })

  it("sorts dates and reports a wholly missing calendar day without filling it in", () => {
    const third = { ...sample, date: "2024-03-01" }
    const { data, quality } = cleanData([third, sample])
    expect(data).toEqual([sample, third])
    expect(quality.expectedServiceDays).toBe(3)
    expect(quality.issues).toMatchObject([
      { kind: "out-of-order", date: sample.date },
      { kind: "missing-service-day", service: sample.service, date: next.date },
    ])
  })

  it("handles empty input without inventing coverage", () => {
    expect(cleanData([])).toMatchObject({ data: [], quality: { expectedServiceDays: 0, issues: [] } })
  })

  it("fails visibly if a row cannot be placed on the calendar", () => {
    expect(() => cleanData([{ ...sample, date: "2024-02-31" }])).toThrow(/record 1/)
  })
})
