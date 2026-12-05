"use client"

import { DataTable, type DataTableColumn, type DataTableFilter } from "@/app/management/data-table"
import type { AdminWorkerRunDto } from "@/api/contracts"

function formatDateTime(value: string | null): string {
  if (value === null) return "—"
  return new Intl.DateTimeFormat("ar-EG", { dateStyle: "short", timeStyle: "short" }).format(new Date(value))
}

function formatDuration(ms: number | null): string {
  if (ms === null) return "—"
  if (ms < 1000) return `${ms} مللي`
  return `${(ms / 1000).toFixed(ms % 1000 === 0 ? 0 : 1)} ث`
}

function statusLabel(status: string | null): string {
  if (status === "ok") return "ناجح"
  if (status === "failed") return "فشل"
  if (status === "running") return "يعمل"
  if (status === null) return "لم يعمل"
  return status
}

function statusBadgeClass(status: string | null): string {
  if (status === "ok") return "badge badge-paid"
  if (status === "failed") return "badge badge-alert"
  return "badge"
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

const columns: readonly DataTableColumn<AdminWorkerRunDto>[] = [
  {
    key: "start",
    header: "البدء",
    sortValue: (r) => r.startedAt,
    render: (run) => <span className="num text-sm text-muted" dir="ltr">{formatDateTime(run.startedAt)}</span>,
  },
  {
    key: "finish",
    header: "الانتهاء",
    sortValue: (r) => r.finishedAt ?? "",
    render: (run) => <span className="num text-sm text-muted" dir="ltr">{formatDateTime(run.finishedAt)}</span>,
  },
  {
    key: "status",
    header: "الحالة",
    render: (run) => <span className={statusBadgeClass(run.status)}>{statusLabel(run.status)}</span>,
  },
  {
    key: "duration",
    header: "المدة",
    sortValue: (r) => r.durationMs ?? -1,
    render: (run) => <span className="num text-sm" dir="ltr">{formatDuration(run.durationMs)}</span>,
  },
  {
    key: "summary",
    header: "الملخص / الخطأ",
    render: (run) =>
      run.error ? (
        <span className="text-sm text-red-700">{run.error}</span>
      ) : (
        <span className="text-sm text-muted">{formatSummary(run.summary)}</span>
      ),
  },
]

const filters: readonly DataTableFilter<AdminWorkerRunDto>[] = [
  {
    id: "status",
    label: "الحالة",
    options: [
      { value: "ok", label: "ناجح" },
      { value: "failed", label: "فشل" },
      { value: "running", label: "يعمل" },
    ],
    predicate: (row, value) => row.status === value,
  },
]

export function WorkerRunsTable({ runs }: { runs: readonly AdminWorkerRunDto[] }) {
  return (
    <DataTable
      columns={columns}
      rows={runs}
      getRowKey={(r) => r.id}
      searchValue={(r) => `${r.error ?? ""} ${typeof r.summary === "string" ? r.summary : JSON.stringify(r.summary ?? "")}`}
      filters={filters}
      initialSort={{ key: "start", dir: "desc" }}
      emptyMessage="لا توجد تشغيلات مسجّلة."
      renderCard={(run) => (
        <article className="rounded-2xl border border-line bg-surface p-4 shadow-e1">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-ink">{formatDateTime(run.startedAt)}</p>
              <p className="num mt-1 text-xs text-muted" dir="ltr">{formatDateTime(run.finishedAt)}</p>
            </div>
            <span className={statusBadgeClass(run.status)}>{statusLabel(run.status)}</span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
            <div><p className="card-kicker">المدة</p><p className="num mt-1" dir="ltr">{formatDuration(run.durationMs)}</p></div>
          </div>
          <div className="mt-3 text-sm">
            {run.error ? (
              <span className="text-red-700">{run.error}</span>
            ) : (
              <span className="text-muted">{formatSummary(run.summary)}</span>
            )}
          </div>
        </article>
      )}
    />
  )
}
