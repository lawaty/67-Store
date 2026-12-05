"use client"

import { DataTable, type DataTableColumn, type DataTableFilter } from "@/app/management/data-table"
import type { AdminWorkerLogDto } from "@/api/contracts"

function formatDateTime(value: string | null): string {
  if (value === null) return "—"
  return new Intl.DateTimeFormat("ar-EG", { dateStyle: "short", timeStyle: "short" }).format(new Date(value))
}

function formatSummary(summary: unknown): string {
  if (summary === null || summary === undefined) return "—"
  if (typeof summary === "string") return summary
  try {
    const text = JSON.stringify(summary)
    return text.length > 120 ? `${text.slice(0, 117)}...` : text
  } catch {
    return "—"
  }
}

const columns: readonly DataTableColumn<AdminWorkerLogDto>[] = [
  {
    key: "time",
    header: "الوقت",
    sortValue: (l) => l.at,
    render: (log) => <span className="num text-sm text-muted" dir="ltr">{formatDateTime(log.at)}</span>,
  },
  {
    key: "level",
    header: "المستوى",
    sortValue: (l) => l.level,
    render: (log) => <span className="badge">{log.level}</span>,
  },
  {
    key: "message",
    header: "الرسالة",
    render: (log) => <span className="text-sm">{log.message}</span>,
  },
  {
    key: "context",
    header: "السياق",
    render: (log) => <span className="text-sm text-muted">{formatSummary(log.context)}</span>,
  },
]

const filters: readonly DataTableFilter<AdminWorkerLogDto>[] = [
  {
    id: "level",
    label: "المستوى",
    options: [
      { value: "info", label: "info" },
      { value: "warn", label: "warn" },
      { value: "error", label: "error" },
      { value: "debug", label: "debug" },
    ],
    predicate: (row, value) => row.level === value,
  },
]

export function WorkerLogsTable({ logs }: { logs: readonly AdminWorkerLogDto[] }) {
  return (
    <DataTable
      columns={columns}
      rows={logs}
      getRowKey={(l) => l.id}
      searchValue={(l) => `${l.message} ${l.level}`}
      filters={filters}
      initialSort={{ key: "time", dir: "desc" }}
      emptyMessage="لا توجد سجلات تقنية لآخر تشغيل."
      renderCard={(log) => (
        <article className="rounded-2xl border border-line bg-surface p-4 shadow-e1">
          <div className="flex items-start justify-between gap-3">
            <span className="num text-sm text-muted" dir="ltr">{formatDateTime(log.at)}</span>
            <span className="badge">{log.level}</span>
          </div>
          <p className="mt-3 text-sm">{log.message}</p>
          <p className="mt-2 text-sm text-muted">{formatSummary(log.context)}</p>
        </article>
      )}
    />
  )
}
