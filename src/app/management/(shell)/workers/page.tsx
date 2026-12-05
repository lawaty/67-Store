/**
 * /management/workers route: lists background workers, their last run status,
 * schedule, and metrics-series configuration.
 */

import Link from "next/link"
import { adminGet } from "@/frontend/admin"
import type { AdminWorkerDto } from "@/api/contracts"
import { WorkerListTable } from "./worker-list-table"

export const dynamic = "force-dynamic"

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

export default async function WorkersPage() {
  const workers = await adminGet<AdminWorkerDto[]>("/api/admin/workers")

  const total = workers.length
  const enabledCount = workers.filter((w) => w.enabled).length
  const failedCount = workers.filter((w) => w.lastStatus === "failed").length
  const neverCount = workers.filter((w) => w.lastStatus === null).length

  return (
    <main>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="eyebrow">الخلفية</p>
          <h1 className="display-2 mt-3">العاملون</h1>
          <p className="lede mt-2 text-sm">حالة العاملين الدوريين وآخر تشغيلاتهم وإعدادات القياس.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/management/workers" className="btn btn-ghost">تحديث</Link>
        </div>
      </header>

      <div className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <div className="card">
          <div className="card-body">
            <p className="card-kicker">الإجمالي</p>
            <p className="card-amount" dir="ltr">{total}</p>
            <p className="card-desc">عامل مسجّل</p>
          </div>
        </div>
        <div className="card">
          <div className="card-body">
            <p className="card-kicker">مفعّل</p>
            <p className="card-amount" dir="ltr">{enabledCount}</p>
            <p className="card-desc">من إجمالي {total}</p>
          </div>
        </div>
        <div className="card">
          <div className="card-body">
            <p className="card-kicker">فشل آخر تشغيل</p>
            <p className="card-amount" dir="ltr">{failedCount}</p>
            <p className="card-desc">يحتاج متابعة</p>
          </div>
        </div>
        <div className="card">
          <div className="card-body">
            <p className="card-kicker">لم يعمل بعد</p>
            <p className="card-amount" dir="ltr">{neverCount}</p>
            <p className="card-desc">بدون تشغيل سابق</p>
          </div>
        </div>
      </div>

      {workers.length === 0 ? (
        <p className="empty mt-3">لا يوجد عاملون مسجّلون.</p>
      ) : (
        <WorkerListTable workers={workers} />
      )}
    </main>
  )
}
