"use client"

import Link from "next/link"
import { DataTable, type DataTableColumn, type DataTableFilter } from "@/app/management/data-table"
import type { AdminWorkerDto } from "@/api/contracts"

function formatDateTime(value: string | null): string {
  if (value === null) {
    return "—"
  }
  return new Intl.DateTimeFormat("ar-EG", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value))
}

function formatDuration(ms: number | null): string {
  if (ms === null) {
    return "—"
  }
  if (ms < 1000) {
    return `${ms} مللي`
  }
  return `${(ms / 1000).toFixed(ms % 1000 === 0 ? 0 : 1)} ث`
}

function formatSeconds(seconds: number): string {
  if (seconds % 3600 === 0) {
    return `${seconds / 3600} س`
  }
  if (seconds % 60 === 0) {
    return `${seconds / 60} د`
  }
  return `${seconds} ث`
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

const columns: readonly DataTableColumn<AdminWorkerDto>[] = [
  {
    key: "worker",
    header: "العامل",
    sortValue: (w) => w.label,
    className: "relative z-10",
    render: (worker) => (
      <>
        <Link
          href={`/management/workers/${encodeURIComponent(worker.key)}`}
          className="absolute inset-0 z-20"
          aria-label={`فتح تفاصيل ${worker.label}`}
        />
        <div className="relative z-10">
          <p>{worker.label}</p>
          <p className="num mt-1 text-xs text-muted" dir="ltr">{worker.key}</p>
        </div>
      </>
    ),
  },
  {
    key: "status",
    header: "الحالة",
    className: "relative z-10",
    render: (worker) => (
      <div className="flex flex-col gap-1">
        <span className={worker.enabled ? "badge badge-paid" : "badge"}>
          {worker.enabled ? "مفعّل" : "معطّل"}
        </span>
        <span className={statusBadgeClass(worker.lastStatus)}>{statusLabel(worker.lastStatus)}</span>
      </div>
    ),
  },
  {
    key: "lastRun",
    header: "آخر تشغيل",
    sortValue: (w) => w.lastRunAt ?? "",
    className: "relative z-10",
    render: (worker) => <span className="num text-sm text-muted">{formatDateTime(worker.lastRunAt)}</span>,
  },
  {
    key: "nextRun",
    header: "التشغيل القادم",
    sortValue: (w) => w.nextRunAt ?? "",
    className: "relative z-10",
    render: (worker) => <span className="num text-sm text-muted">{formatDateTime(worker.nextRunAt)}</span>,
  },
  {
    key: "interval",
    header: "الفاصل",
    sortValue: (w) => w.intervalSeconds,
    className: "relative z-10",
    render: (worker) => <span className="num" dir="ltr">{formatSeconds(worker.intervalSeconds)}</span>,
  },
  {
    key: "duration",
    header: "المدة",
    sortValue: (w) => w.lastDurationMs ?? -1,
    className: "relative z-10",
    render: (worker) => <span className="num text-sm" dir="ltr">{formatDuration(worker.lastDurationMs)}</span>,
  },
  {
    key: "series",
    header: "السلسلة",
    className: "relative z-10",
    render: (worker) =>
      worker.series ? (
        <div className="text-sm text-muted">
          <p><span className="num" dir="ltr">نافذة {formatSeconds(worker.series.windowSeconds)}</span></p>
          <p><span className="num" dir="ltr">احتفاظ {formatSeconds(worker.series.retentionSeconds)}</span></p>
          <p>{worker.series.enabled ? "مفعّلة" : "معطّلة"}</p>
        </div>
      ) : (
        <span className="text-muted">—</span>
      ),
  },
  {
    key: "lastError",
    header: "آخر خطأ",
    className: "relative z-10",
    render: (worker) =>
      worker.lastError ? (
        <span className="line-clamp-2 text-sm text-red-700" title={worker.lastError}>{worker.lastError}</span>
      ) : (
        <span className="text-muted">—</span>
      ),
  },
]

const filters: readonly DataTableFilter<AdminWorkerDto>[] = [
  {
    id: "status",
    label: "الحالة",
    options: [
      { value: "enabled", label: "مفعّل" },
      { value: "disabled", label: "معطّل" },
    ],
    predicate: (row, value) => (value === "enabled" ? row.enabled : !row.enabled),
  },
]

export function WorkerListTable({ workers }: { workers: readonly AdminWorkerDto[] }) {
  return (
    <DataTable
      className="mt-4"
      columns={columns}
      rows={workers}
      getRowKey={(w) => w.key}
      searchValue={(w) => `${w.key} ${w.label} ${w.lastError ?? ""}`}
      filters={filters}
      initialSort={{ key: "worker", dir: "asc" }}
      emptyMessage="لا يوجد عاملون مسجّلون."
      renderCard={(worker) => (
        <article className="relative rounded-2xl border border-line bg-surface p-4 shadow-e1">
          <Link
            href={`/management/workers/${encodeURIComponent(worker.key)}`}
            className="absolute inset-0 z-20"
            aria-label={`فتح تفاصيل ${worker.label}`}
          />
          <div className="relative z-10">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-ink">{worker.label}</p>
                <p className="num mt-1 text-xs text-muted" dir="ltr">{worker.key}</p>
              </div>
              <div className="flex flex-col items-end gap-1">
                <span className={worker.enabled ? "badge badge-paid" : "badge"}>
                  {worker.enabled ? "مفعّل" : "معطّل"}
                </span>
                <span className={statusBadgeClass(worker.lastStatus)}>{statusLabel(worker.lastStatus)}</span>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
              <div><p className="card-kicker">آخر تشغيل</p><p className="num mt-1 text-muted">{formatDateTime(worker.lastRunAt)}</p></div>
              <div><p className="card-kicker">القادم</p><p className="num mt-1 text-muted">{formatDateTime(worker.nextRunAt)}</p></div>
              <div><p className="card-kicker">الفاصل</p><p className="num mt-1" dir="ltr">{formatSeconds(worker.intervalSeconds)}</p></div>
              <div><p className="card-kicker">المدة</p><p className="num mt-1" dir="ltr">{formatDuration(worker.lastDurationMs)}</p></div>
            </div>
            {worker.series ? (
              <div className="mt-3 text-sm text-muted">
                <p className="card-kicker">السلسلة</p>
                <p className="mt-1"><span className="num" dir="ltr">نافذة {formatSeconds(worker.series.windowSeconds)}</span> · <span className="num" dir="ltr">احتفاظ {formatSeconds(worker.series.retentionSeconds)}</span> · {worker.series.enabled ? "مفعّلة" : "معطّلة"}</p>
              </div>
            ) : null}
            {worker.lastError ? (
              <p className="mt-3 line-clamp-2 text-sm text-red-700" title={worker.lastError}>{worker.lastError}</p>
            ) : null}
          </div>
        </article>
      )}
    />
  )
}
