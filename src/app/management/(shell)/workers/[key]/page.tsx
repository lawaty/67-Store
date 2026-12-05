/**
 * /management/workers/[key] route: worker detail, settings, runs, and technical logs.
 */

import Link from "next/link"
import { adminGet } from "@/frontend/admin"
import type { AdminWorkerDetailDto } from "@/api/contracts"
import { decodePathSegment } from "@/shared/path"
import {
  MIN_WORKER_INTERVAL_SECONDS,
  MAX_WORKER_INTERVAL_SECONDS,
  MIN_TRACKING_WINDOW_SECONDS,
  MAX_TRACKING_WINDOW_SECONDS,
  MIN_TRACKING_RETENTION_SECONDS,
  MAX_TRACKING_RETENTION_SECONDS,
} from "@/shared/worker-settings"
import { saveWorkerSettings } from "../../actions"
import { FormModal } from "@/app/form-modal"
import { WorkerRunsTable } from "../worker-runs-table"
import { WorkerLogsTable } from "../worker-logs-table"

export const dynamic = "force-dynamic"

function formatDateTime(value: string | null): string {
  if (value === null) return "—"
  return new Intl.DateTimeFormat("ar-EG", { dateStyle: "short", timeStyle: "short" }).format(new Date(value))
}

function formatDuration(ms: number | null): string {
  if (ms === null) return "—"
  if (ms < 1000) return `${ms} مللي`
  return `${(ms / 1000).toFixed(ms % 1000 === 0 ? 0 : 1)} ث`
}

function formatSeconds(seconds: number): string {
  if (seconds % 3600 === 0) return `${seconds / 3600} س`
  if (seconds % 60 === 0) return `${seconds / 60} د`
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

function isStale(nextRunAt: string | null): boolean {
  if (nextRunAt === null) return false
  return new Date(nextRunAt).getTime() < Date.now()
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

export default async function WorkerDetailPage({ params }: { params: Promise<{ key: string }> }) {
  const { key: rawKey } = await params
  const key = decodePathSegment(rawKey)
  const { worker, runs, logs } = await adminGet<AdminWorkerDetailDto>(`/api/admin/workers/${encodeURIComponent(key)}`)
  const stale = isStale(worker.nextRunAt)

  return (
    <main>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">تفاصيل العامل</p>
          <h1 className="display-2 mt-3">{worker.label}</h1>
          <p className="num mt-2 text-sm text-muted" dir="ltr">{worker.key}</p>
          <Link href="/management/workers" className="mt-2 inline-block text-sm text-muted underline">الرجوع للعاملين</Link>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className={worker.enabled ? "badge badge-paid" : "badge"}>{worker.enabled ? "مفعّل" : "معطّل"}</span>
            <span className={statusBadgeClass(worker.lastStatus)}>{statusLabel(worker.lastStatus)}</span>
            {stale ? <span className="badge badge-alert">متأخر</span> : null}
          </div>
        </div>

        <FormModal triggerLabel="تعديل العامل" title="تعديل العامل" triggerClassName="btn btn-primary">
          <form action={saveWorkerSettings} className="mt-4 space-y-4">
            <input type="hidden" name="key" value={worker.key} />
            <div className="field">
              <label htmlFor="intervalSeconds">الفاصل (ثانية)</label>
              <input id="intervalSeconds" name="intervalSeconds" type="number" inputMode="numeric" min={MIN_WORKER_INTERVAL_SECONDS} max={MAX_WORKER_INTERVAL_SECONDS} required defaultValue={worker.intervalSeconds} />
              <p className="hint">الحدود: {MIN_WORKER_INTERVAL_SECONDS}–{MAX_WORKER_INTERVAL_SECONDS} ثانية.</p>
            </div>
            <div className="field">
              <label className="inline-flex items-center gap-2">
                <input type="checkbox" name="enabled" defaultChecked={worker.enabled} />
                مفعّل
              </label>
            </div>

            {worker.series ? (
              <div className="space-y-4 border-t border-line pt-4">
                <p className="card-kicker">إعدادات السلسلة</p>
                <div className="field">
                  <label htmlFor="windowSeconds">النافذة (ثانية)</label>
                  <input id="windowSeconds" name="windowSeconds" type="number" inputMode="numeric" min={MIN_TRACKING_WINDOW_SECONDS} max={MAX_TRACKING_WINDOW_SECONDS} required defaultValue={worker.series.windowSeconds} />
                  <p className="hint">الحدود: {MIN_TRACKING_WINDOW_SECONDS}–{MAX_TRACKING_WINDOW_SECONDS} ثانية.</p>
                </div>
                <div className="field">
                  <label htmlFor="retentionSeconds">الاحتفاظ (ثانية)</label>
                  <input id="retentionSeconds" name="retentionSeconds" type="number" inputMode="numeric" min={MIN_TRACKING_RETENTION_SECONDS} max={MAX_TRACKING_RETENTION_SECONDS} required defaultValue={worker.series.retentionSeconds} />
                  <p className="hint">الحدود: {MIN_TRACKING_RETENTION_SECONDS}–{MAX_TRACKING_RETENTION_SECONDS} ثانية.</p>
                </div>
              </div>
            ) : null}

            <button type="submit" className="btn btn-primary">حفظ الإعدادات</button>
          </form>
        </FormModal>
      </header>

      <div className="kpi-grid mt-4">
        <article className="card">
          <p className="card-kicker">آخر تشغيل</p>
          <p className="card-amount-text"><span className="num" dir="ltr">{formatDateTime(worker.lastRunAt)}</span></p>
        </article>
        <article className="card">
          <p className="card-kicker">التشغيل القادم</p>
          <p className="card-amount-text"><span className="num" dir="ltr">{formatDateTime(worker.nextRunAt)}</span></p>
        </article>
        <article className="card">
          <p className="card-kicker">الفاصل</p>
          <p className="card-amount-text"><span className="num" dir="ltr">{formatSeconds(worker.intervalSeconds)}</span></p>
        </article>
        <article className="card">
          <p className="card-kicker">آخر مدة</p>
          <p className="card-amount-text"><span className="num" dir="ltr">{formatDuration(worker.lastDurationMs)}</span></p>
        </article>
      </div>

      {worker.lastError ? <p className="alert mt-4">آخر خطأ: {worker.lastError}</p> : null}

      <div className="mt-4">
        <article className="card">
          <p className="card-kicker">سجل التشغيل</p>
          <h2 className="card-title mt-2">النشاط</h2>
          <div className="mt-3">
            <WorkerRunsTable runs={runs} />
          </div>
        </article>
      </div>

      <section className="mt-4">
        <article className="card">
          <p className="card-kicker">السجل التقني</p>
          <h2 className="card-title mt-2">سجلات آخر تشغيل</h2>
          <p className="card-desc mt-1">السجلات المعروضة تخص آخر تشغيل فقط.</p>
          <div className="mt-3">
            <WorkerLogsTable logs={logs} />
          </div>
        </article>
      </section>
    </main>
  )
}
