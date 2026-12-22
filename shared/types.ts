export type Measurement = "requests" | "errors" | "p95_ms" | "cost_usd"

export type UsageRow = {
  date: string
  service: string
  region: string
} & Record<Measurement, number | null>

export type QualityIssue = {
  date: string
  service: string
  region?: string
} & (
  | { kind: "duplicate" | "out-of-order" | "missing-service-day" }
  | { kind: "conflict"; excluded: string[]; retained: string | null }
  | { kind: "measurement"; field: Measurement; value: unknown }
)

export interface UsageResponse {
  data: UsageRow[]
  quality: {
    originalRecords: number
    usableRecords: number
    duplicatesRemoved: number
    ambiguousRecordsExcluded: number
    missingLatencyValues: number
    negativeCosts: number
    expectedServiceDays: number
    availableServiceDays: number
    missingServiceDays: number
    issues: QualityIssue[]
  }
}
