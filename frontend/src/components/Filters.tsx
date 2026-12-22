import { useState } from "react"
import { Popover } from "@base-ui/react/popover"
import { CalendarDays, ChevronDown, Layers, RotateCcw } from "lucide-react"
import { Button } from "./ui/button"
import { dayBefore, prettyDate } from "../metrics"

export type Filters = { service: string; start: string; end: string }

export function initialFilters(services: string[], dates: string[]): Filters {
  const params = new URLSearchParams(location.search)
  const service = params.get("service") ?? ""
  const from = params.get("from") ?? "",
    to = params.get("to") ?? ""
  const end = dates.includes(to) ? to : dates.at(-1)!
  return {
    service: services.includes(service) ? service : "",
    start: dates.includes(from) && from <= end ? from : dates[0],
    end,
  }
}

export function controlsUrl(filters: Filters, dates: string[]) {
  const url = new URL(location.href)
  const { service, start, end } = filters
  for (const [key, value] of Object.entries({
    service,
    from: start !== dates[0] ? start : "",
    to: end !== dates.at(-1) ? end : "",
  })) {
    if (value) url.searchParams.set(key, value)
    else url.searchParams.delete(key)
  }
  return url
}

export function Controls({
  filters,
  dates,
  services,
  update,
}: {
  filters: Filters
  dates: string[]
  services: string[]
  update: (next: Filters) => void
}) {
  const [open, setOpen] = useState(false)
  const [start, setStart] = useState(filters.start)
  const [end, setEnd] = useState(filters.end)
  const min = dates[0],
    max = dates.at(-1)!
  const changed = filters.service || filters.start !== min || filters.end !== max
  function apply(start: string, end: string) {
    update({ ...filters, start, end })
    setOpen(false)
  }
  return (
    <div className="controls">
      {changed && (
        <button
          className="reset"
          title="Reset filters"
          aria-label="Reset filters"
          onClick={() => update({ service: "", start: min, end: max })}
        >
          <RotateCcw />
        </button>
      )}
      <label className="control service-select">
        <Layers />
        <select
          aria-label="Filter by service"
          value={filters.service}
          onChange={(e) => update({ ...filters, service: e.target.value })}
        >
          <option value="">All services</option>
          {services.map((service) => (
            <option key={service}>{service}</option>
          ))}
        </select>
        <ChevronDown />
      </label>
      <Popover.Root
        open={open}
        onOpenChange={(value) => {
          if (value) {
            setStart(filters.start)
            setEnd(filters.end)
          }
          setOpen(value)
        }}
      >
        <Popover.Trigger
          className="control dates"
          aria-label={`Date range ${filters.start} to ${filters.end}`}
        >
          <CalendarDays />
          <span>
            {filters.start !== filters.end && prettyDate(filters.start) + " – "}
            {prettyDate(filters.end, true)}
          </span>
          <ChevronDown />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner align="end" sideOffset={7} collisionPadding={10} className="z-40">
            <Popover.Popup className="range-popup">
              <Popover.Title className="font-semibold">Reporting period</Popover.Title>
              <div className="flex gap-2 my-3">
                {[7, 14].map((n) => (
                  <Button
                    variant="outline"
                    key={n}
                    disabled={dates.length < n}
                    onClick={() => apply(dayBefore(max, n - 1), max)}
                  >
                    Last {n} days
                  </Button>
                ))}
                <Button variant="outline" onClick={() => apply(min, max)}>
                  All dates
                </Button>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  apply(start, end)
                }}
              >
                <label>
                  From
                  <input
                    required
                    type="date"
                    value={start}
                    min={min}
                    max={max}
                    onChange={(e) => setStart(e.target.value)}
                  />
                </label>
                <label>
                  To
                  <input
                    required
                    type="date"
                    value={end}
                    min={min}
                    max={max}
                    onChange={(e) => setEnd(e.target.value)}
                  />
                </label>
                {start > end && <p role="alert">End date must be on or after start date.</p>}
                <Button type="submit" disabled={!start || !end || start > end || start < min || end > max}>
                  Apply range
                </Button>
              </form>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </div>
  )
}
