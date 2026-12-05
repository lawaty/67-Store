"use client"

import React, { useEffect, useMemo, useState } from "react"
import type { ReactNode } from "react"

export type DataTableColumn<T> = {
  key: string
  header: string
  render?: (row: T) => ReactNode
  sortValue?: (row: T) => string | number
  align?: "start" | "center" | "end"
  className?: string
}

export type DataTableFilter<T> = {
  id: string
  label: string
  options: readonly { value: string; label: string }[]
  predicate: (row: T, value: string) => boolean
}

export type DataTableProps<T> = {
  columns: readonly DataTableColumn<T>[]
  rows: readonly T[]
  getRowKey: (row: T) => string | number
  searchValue?: (row: T) => string
  filters?: readonly DataTableFilter<T>[]
  initialSort?: { key: string; dir: "asc" | "desc" }
  pageSize?: number
  emptyMessage?: string
  renderCard?: (row: T) => ReactNode
  toolbarExtra?: ReactNode
  title?: string
  description?: string
  headerActions?: ReactNode
  className?: string
}

function alignClass(align?: "start" | "center" | "end"): string {
  if (align === "center") return "text-center"
  if (align === "end") return "text-end"
  return "text-start"
}

export function DataTable<T>({
  columns,
  rows,
  getRowKey,
  searchValue,
  filters,
  initialSort,
  pageSize,
  emptyMessage = "لا توجد بيانات.",
  renderCard,
  toolbarExtra,
  title,
  description,
  headerActions,
  className,
}: DataTableProps<T>) {
  const [query, setQuery] = useState("")
  const [filterValues, setFilterValues] = useState<Record<string, string>>({})
  const [sort, setSort] = useState<{ key: string; dir: "asc" | "desc" } | undefined>(
    initialSort,
  )
  const [page, setPage] = useState(1)

  useEffect(() => {
    setPage(1)
  }, [query, filterValues])

  const filteredSorted = useMemo(() => {
    let result: T[] = rows.slice() as T[]

    if (searchValue) {
      const q = query.trim().toLowerCase()
      if (q !== "") {
        result = result.filter((row) =>
          searchValue(row).toLowerCase().includes(q),
        )
      }
    }

    if (filters && filters.length > 0) {
      for (const filter of filters) {
        const value = filterValues[filter.id] ?? ""
        if (value !== "") {
          result = result.filter((row) => filter.predicate(row, value))
        }
      }
    }

    if (sort) {
      const column = columns.find((c) => c.key === sort.key)
      if (column && column.sortValue) {
        const sortValue = column.sortValue
        const dir = sort.dir
        const indexed = result.map((row, index) => ({
          row,
          index,
          value: sortValue(row),
        }))
        indexed.sort((a, b) => {
          if (a.value < b.value) return dir === "asc" ? -1 : 1
          if (a.value > b.value) return dir === "asc" ? 1 : -1
          return a.index - b.index
        })
        result = indexed.map((item) => item.row)
      }
    }

    return result
  }, [rows, searchValue, query, filters, filterValues, sort, columns])

  const totalPages = pageSize
    ? Math.max(1, Math.ceil(filteredSorted.length / pageSize))
    : 1
  const currentPage = Math.min(page, totalPages)
  const pageRows = pageSize
    ? filteredSorted.slice(
        (currentPage - 1) * pageSize,
        currentPage * pageSize,
      )
    : filteredSorted

  function toggleSort(key: string) {
    setSort((prev) => {
      if (prev && prev.key === key) {
        return { key, dir: prev.dir === "asc" ? "desc" : "asc" }
      }
      return { key, dir: "asc" }
    })
  }

  const showPagination = Boolean(pageSize) && filteredSorted.length > 0

  const showHeader = Boolean(title || description || headerActions)

  return (
    <div className={["flex flex-col gap-4", className].filter(Boolean).join(" ")}>
      {showHeader && (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            {title && <h2 className="text-base font-bold text-ink">{title}</h2>}
            {description && (
              <p className={title ? "mt-1 text-sm text-muted" : "text-sm text-muted"}>
                {description}
              </p>
            )}
          </div>
          {headerActions && (
            <div className="flex flex-wrap items-center gap-3">{headerActions}</div>
          )}
        </div>
      )}

      {(searchValue || (filters && filters.length > 0) || toolbarExtra) && (
        <div className="flex items-center gap-3 overflow-x-auto">
          {searchValue && (
            <input
              className="input w-auto w-56 shrink-0"
              type="search"
              placeholder="بحث…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          )}
          {filters &&
            filters.map((filter) => (
              <select
                key={filter.id}
                className="input w-auto w-44 shrink-0"
                value={filterValues[filter.id] ?? ""}
                onChange={(e) =>
                  setFilterValues((prev) => ({
                    ...prev,
                    [filter.id]: e.target.value,
                  }))
                }
              >
                <option value="">{filter.label}</option>
                {filter.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            ))}
          {toolbarExtra && <div className="shrink-0">{toolbarExtra}</div>}
        </div>
      )}

      {filteredSorted.length === 0 ? (
        <p className="empty">{emptyMessage}</p>
      ) : (
        <>
          <div
            className={
              renderCard
                ? "table-desktop overflow-hidden rounded-2xl border border-line"
                : "overflow-x-auto rounded-2xl border border-line"
            }
          >
            <table className="table">
              <thead>
                <tr>
                  {columns.map((column) => {
                    const sortable = Boolean(column.sortValue)
                    const active = sort?.key === column.key
                    return (
                      <th
                        key={column.key}
                        className={[alignClass(column.align), column.className]
                          .filter(Boolean)
                          .join(" ")}
                        aria-sort={
                          active
                            ? sort?.dir === "asc"
                              ? "ascending"
                              : "descending"
                            : undefined
                        }
                        onClick={sortable ? () => toggleSort(column.key) : undefined}
                        style={sortable ? { cursor: "pointer" } : undefined}
                      >
                        {column.header}
                        {active && (
                          <span className="ms-1 text-xs">
                            {sort?.dir === "asc" ? "▲" : "▼"}
                          </span>
                        )}
                      </th>
                    )
                  })}
                </tr>
              </thead>
              <tbody>
                {pageRows.map((row) => (
                  <tr key={getRowKey(row)}>
                    {columns.map((column) => (
                      <td
                        key={column.key}
                        className={[alignClass(column.align), column.className]
                          .filter(Boolean)
                          .join(" ")}
                      >
                        {column.render
                          ? column.render(row)
                          : String((row as unknown as Record<string, unknown>)[column.key])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {renderCard && (
            <div className="table-cards">
              {pageRows.map((row) => (
                <React.Fragment key={getRowKey(row)}>
                  {renderCard(row)}
                </React.Fragment>
              ))}
            </div>
          )}
        </>
      )}

      {showPagination && (
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            className="btn btn-ghost"
            disabled={currentPage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            السابق
          </button>
          <span>
            {(currentPage - 1) * (pageSize as number) + 1}–{Math.min(currentPage * (pageSize as number), filteredSorted.length)} من {filteredSorted.length}
          </span>
          <button
            type="button"
            className="btn btn-ghost"
            disabled={currentPage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            التالي
          </button>
        </div>
      )}
    </div>
  )
}
