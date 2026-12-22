import { useState } from "react"
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronRight, Search } from "lucide-react"
import { format, prettyDate, type Summary } from "../metrics"
import { Sparkline } from "./Trend"

const columns = {
  service: "Service",
  region: "Region",
  requests: "Requests",
  errors: "Errors",
  rate: "Error rate",
  latency: "P95 latency",
}
type Column = keyof typeof columns
function cell(row: Summary, column: Column) {
  return column === "service" || column === "region" ? row[column] : row.latest[column]
}

export function Services({ rows, inspect }: { rows: Summary[]; inspect: (service: string) => void }) {
  const [search, setSearch] = useState("")
  const [sort, setSort] = useState<{ column: Column; asc: boolean }>({ column: "rate", asc: false })
  const filtered = rows.filter((r) => r.service.toLowerCase().includes(search.trim().toLowerCase()))
  const ordered = filtered.sort((a, b) => {
    const x = cell(a, sort.column),
      y = cell(b, sort.column)
    if (x === null) return y === null ? 0 : 1
    if (y === null) return -1
    return (x < y ? -1 : x > y ? 1 : 0) * (sort.asc ? 1 : -1)
  })
  const max = Math.max(...rows.flatMap((r) => r.series.map((d) => d.rate ?? 0)))
  const date = rows[0].latest.date
  return (
    <section className="panel services">
      <div className="table-heading">
        <h2>
          Services <span className="count">{ordered.length}</span>
        </h2>
        {rows.length > 1 ? (
          <label className="searchbox">
            <Search />
            <input
              type="search"
              aria-label="Search services"
              placeholder="Search services"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
        ) : (
          <span>{prettyDate(date, true)}</span>
        )}
      </div>
      <table>
        <caption className="sr-only">
          Service metrics for {prettyDate(date, true)}. Select a service to inspect it.
        </caption>
        <thead>
          <tr>
            {(Object.keys(columns) as Column[]).map((column) => {
              const active = column === sort.column
              const Icon = !active ? ArrowUpDown : sort.asc ? ArrowUp : ArrowDown
              return (
                <th
                  key={column}
                  className={column}
                  aria-sort={!active ? "none" : sort.asc ? "ascending" : "descending"}
                >
                  <button
                    onClick={() =>
                      setSort({
                        column,
                        asc: active ? !sort.asc : column === "service" || column === "region",
                      })
                    }
                  >
                    {columns[column]}
                    <Icon size={13} />
                  </button>
                </th>
              )
            })}
            <th className="history">Error trend · {rows[0].series.length}d</th>
            <th className="open">
              <span className="sr-only">Inspect</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {ordered.map((row) => (
            <tr key={row.service} onClick={(event) => event.currentTarget.querySelector("button")?.click()}>
              <td className="service">
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    e.currentTarget.focus({ preventScroll: true })
                    inspect(row.service)
                  }}
                >
                  {row.service}
                </button>
              </td>
              <td className="region">{row.region}</td>
              <td className="requests">{format(row.latest.requests, "requests")}</td>
              <td className="errors">{format(row.latest.errors, "errors")}</td>
              <td className="rate">{format(row.latest.rate, "rate")}</td>
              <td className="latency">{format(row.latest.latency, "latency")}</td>
              <td className="history">
                <Sparkline series={row.series} max={max} />
              </td>
              <td className="open">
                <ChevronRight size={16} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!ordered.length && (
        <div className="empty">
          No matching services.{" "}
          <button className="link" onClick={() => setSearch("")}>
            Clear search
          </button>
        </div>
      )}
    </section>
  )
}
