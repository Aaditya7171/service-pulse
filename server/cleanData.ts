import type { Measurement, QualityIssue, UsageResponse, UsageRow } from "../shared/types.ts"

const fields: Measurement[] = ["requests", "errors", "p95_ms", "cost_usd"]
const normalize = (name: string) => name.trim().toLowerCase()

// A spelling gets one vote per date, regardless of duplicates or region count.
function canonicalName(rows: UsageRow[]) {
  const dates = new Map<string, Set<string>>()
  for (const { service, date } of rows) {
    if (!dates.has(service)) dates.set(service, new Set())
    dates.get(service)!.add(date)
  }
  const ranking = [...dates].sort((a, b) => b[1].size - a[1].size)
  return ranking[0][1].size === ranking[1]?.[1].size ? null : ranking[0][0]
}

function checkMeasurements(row: UsageRow, issues: QualityIssue[]) {
  const { date, service, region } = row
  for (const field of fields) {
    const value = row[field]
    const isCount = field === "requests" || field === "errors"
    if (value == null || !Number.isFinite(value) || value < 0 ||
        (isCount && !Number.isSafeInteger(value)) ||
        (field === "errors" && row.requests !== null && value > row.requests)) {
      issues.push({ kind: "measurement", date, service, region, field, value: value ?? null })
      row[field] = null
    }
  }
}

export function cleanData(rows: readonly UsageRow[]): UsageResponse {
  const issues: QualityIssue[] = []
  const data: UsageRow[] = []
  const seen = new Set<string>()
  const services = new Map<string, UsageRow[]>()
  let duplicatesRemoved = 0
  let ambiguousRecordsExcluded = 0

  for (const [index, row] of rows.entries()) {
    const { date, service, region } = row
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0, 10) !== date || !service?.trim() || !region?.trim()) {
      throw new Error(`Invalid reporting date, service or region in record ${index + 1}`)
    }
    if (index > 0 && date < rows[index - 1].date) {
      issues.push({ kind: "out-of-order", date, service, region })
    }
    const signature = JSON.stringify([date, service, region, ...fields.map(key => row[key])])
    if (seen.has(signature)) {
      duplicatesRemoved++
      issues.push({ kind: "duplicate", date, service, region })
      continue
    }
    seen.add(signature)
    const key = normalize(service)
    if (!services.has(key)) services.set(key, [])
    services.get(key)!.push({ ...row, service: service.trim() })
  }

  const dates = [...new Set(rows.map(row => row.date))].sort()
  const calendar: string[] = []
  if (dates.length) {
    const end = Date.parse(dates[dates.length - 1])
    for (let day = Date.parse(dates[0]); day <= end; day += 86_400_000) {
      calendar.push(new Date(day).toISOString().slice(0, 10))
    }
  }

  let availableServiceDays = 0
  for (const [key, records] of services) {
    const canonical = canonicalName(records)
    const service = canonical ?? key
    const reported = new Set<string>()
    const groups = Map.groupBy(records, row => JSON.stringify([row.date, row.region]))
    for (const group of groups.values()) {
      const { date, region } = group[0]
      const candidates = group.length === 1 ? group : group.filter(row => row.service === canonical)
      const selected = candidates.length === 1 ? candidates[0] : null
      if (group.length > 1) {
        const excluded = group.filter(row => row !== selected).map(row => row.service)
        ambiguousRecordsExcluded += excluded.length
        issues.push({ kind: "conflict", date, region, service, excluded, retained: selected?.service ?? null })
      }
      if (!selected) continue
      const row = { ...selected, service }
      checkMeasurements(row, issues)
      data.push(row)
      reported.add(date)
    }
    availableServiceDays += reported.size
    for (const date of calendar) {
      if (!reported.has(date)) issues.push({ kind: "missing-service-day", date, service })
    }
  }

  data.sort((a, b) => a.date.localeCompare(b.date) ||
    a.service.localeCompare(b.service) || a.region.localeCompare(b.region))
  const expectedServiceDays = services.size * calendar.length
  return {
    data,
    quality: {
      originalRecords: rows.length,
      usableRecords: data.length,
      duplicatesRemoved,
      ambiguousRecordsExcluded,
      missingLatencyValues: data.filter(row => row.p95_ms === null).length,
      negativeCosts: issues.filter(issue => issue.kind === "measurement" &&
        issue.field === "cost_usd" && typeof issue.value === "number" && issue.value < 0).length,
      expectedServiceDays,
      availableServiceDays,
      missingServiceDays: expectedServiceDays - availableServiceDays,
      issues,
    },
  }
}
