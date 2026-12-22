import type { RefObject } from "react"
import type { QualityIssue, UsageResponse } from "../../../shared/types"
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "./ui/sheet"
import { Button } from "./ui/button"
import Chart from "./Chart"
import { dayBefore, format, metrics, prettyDate, type Metric, type Summary } from "../metrics"

export type Panel = { type: "service"; service: string } | { type: "quality" | "guide" }

function explain(issue: QualityIssue) {
  switch (issue.kind) {
    case "measurement": {
      const label = {
        p95_ms: "P95 latency",
        requests: "Requests",
        errors: "Errors",
        cost_usd: "Cost (USD)",
      }[issue.field]
      return label + (issue.value == null ? " unavailable" : " excluded (" + String(issue.value) + ")")
    }
    case "conflict":
      return (
        "Excluded " +
        issue.excluded.join(", ") +
        (issue.retained ? ". Kept " + issue.retained : ". Unresolved naming conflict")
      )
    case "missing-service-day":
      return "No record available"
    case "out-of-order":
      return "Reordered by date"
    case "duplicate":
      return "Removed an exact duplicate"
  }
}

function Quality({ quality }: { quality: UsageResponse["quality"] }) {
  return (
    <>
      <SheetTitle>Data quality</SheetTitle>
      <SheetDescription>
        Full dataset · {quality.usableRecords} of {quality.originalRecords} records retained
      </SheetDescription>
      <h3>
        {quality.availableServiceDays} of {quality.expectedServiceDays} service-days available
      </h3>
      <p>
        Each service is expected once per day. Missing readings stay unavailable. Other valid measurements
        still count.
      </p>
      <h3>Processing details</h3>
      <ul>
        {[...quality.issues]
          .sort((a, b) => a.date.localeCompare(b.date))
          .map((issue, i) => (
            <li key={i}>
              <div className="flex justify-between">
                <code>{issue.service}</code>
                <span>{prettyDate(issue.date)}</span>
              </div>
              {explain(issue)}
            </li>
          ))}
      </ul>
      {!quality.issues.length && <p>No issues detected.</p>}
      <p>
        When spellings conflict, a unique match to the spelling used on the most dates wins. Unresolved
        groups are excluded.
      </p>
    </>
  )
}

function Guide() {
  return (
    <>
      <SheetTitle>Metric guide</SheetTitle>
      <SheetDescription>How to read ServicePulse</SheetDescription>
      <h3>Daily snapshot</h3>
      <p>
        Totals describe the final day in the selected range. Changes compare it with the previous calendar
        day, even outside the range. Counts use relative change.
      </p>
      <h3>Error rate</h3>
      <p>
        Total errors divided by total requests, using only records with both values. A change from 1% to 2%
        is one percentage point (pp).
      </p>
      <h3>Weekly insight</h3>
      <p>
        The largest increase compares the last seven days ending on the snapshot date with the seven before
        them. Both weeks must be complete, even for short chart ranges.
      </p>
      <h3>P95 latency</h3>
      <p>
        95% of requests took this long or less. Each reading belongs to a single service, region and date.
        Percentiles cannot be combined from this data.
      </p>
      <h3>Coverage</h3>
      <p>
        Amber circles mark days with partial results. Missing values appear as gaps. Table trends share one
        scale across visible services.
      </p>
    </>
  )
}

function Service({ row, focus }: { row: Summary; focus: () => void }) {
  const { latest, weekly, series } = row
  return (
    <>
      <SheetTitle>
        <code>{row.service}</code>
      </SheetTitle>
      <SheetDescription>
        {row.region} · {prettyDate(latest.date, true)}
      </SheetDescription>
      <dl>
        {(Object.keys(metrics) as Metric[]).map((metric) => (
          <div key={metric}>
            <dt>{metrics[metric]}</dt>
            <dd>{format(latest[metric], metric)}</dd>
          </div>
        ))}
      </dl>
      <h3>Weekly error rate</h3>
      {weekly ? (
        <dl className="weeks">
          <div>
            <dt>
              {prettyDate(dayBefore(latest.date, 13))} – {prettyDate(dayBefore(latest.date, 7))}
            </dt>
            <dd>{format(weekly.previous, "rate")}</dd>
          </div>
          <div>
            <dt>
              {prettyDate(dayBefore(latest.date, 6))} – {prettyDate(latest.date)}
            </dt>
            <dd>{format(weekly.recent, "rate")}</dd>
          </div>
        </dl>
      ) : (
        <p>Two full weeks of comparable readings are unavailable.</p>
      )}
      <h3>Error rate</h3>
      <Chart series={series} metric="rate" small />
      <h3>P95 latency</h3>
      <Chart series={series} metric="latency" small />
      <p>
        {series.filter((d) => d.count).length} of {series.length} days reported. Missing readings appear as
        gaps.
      </p>
      <Button onClick={focus} size="lg">
        Focus on {row.service}
      </Button>
    </>
  )
}

export default function Inspector({
  panel,
  close,
  rows,
  quality,
  focus,
  returnFocus,
}: {
  returnFocus: RefObject<HTMLElement | null>
  panel: Panel | null
  close: () => void
  rows: Summary[]
  quality: UsageResponse["quality"]
  focus: (name: string) => void
}) {
  const row = panel?.type === "service" ? rows.find((r) => r.service === panel.service) : null
  return (
    <Sheet
      open={!!panel}
      onOpenChange={(open) => {
        if (!open) close()
      }}
    >
      <SheetContent
        className="inspector"
        finalFocus={returnFocus}
        initialFocus={() => document.querySelector<HTMLElement>(".inspector [data-slot=sheet-close]")}
      >
        {row ? (
          <Service row={row} focus={() => focus(row.service)} />
        ) : panel?.type === "quality" ? (
          <Quality quality={quality} />
        ) : panel?.type === "guide" ? (
          <Guide />
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
