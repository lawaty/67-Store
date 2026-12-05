// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"

vi.mock("next/link", () => ({
  default: ({ href, children, className, ...props }: any) => (
    <a href={href} className={className} {...props}>{children}</a>
  ),
}))

vi.mock("@/frontend/admin", () => ({
  adminGet: vi.fn(),
}))

vi.mock("../../actions", () => ({
  saveWorkerSettings: vi.fn(),
}))

import { adminGet } from "@/frontend/admin"
import WorkerDetailPage from "./page"

const baseDetail = {
  worker: {
    key: "p2p:usdt",
    label: "سعر P2P",
    intervalSeconds: 300,
    enabled: true,
    lastRunAt: "2026-11-10T10:00:00Z",
    lastStatus: "ok",
    lastDurationMs: 1250,
    lastError: null,
    nextRunAt: "2099-11-10T10:05:00Z",
    series: { key: "p2p:usdt", windowSeconds: 86400, retentionSeconds: 604800, enabled: true },
  },
  runs: [
    { id: "r1", startedAt: "2026-11-10T10:00:00Z", finishedAt: "2026-11-10T10:00:01Z", status: "ok", durationMs: 1250, summary: { count: 2 }, error: null },
    { id: "r2", startedAt: "2026-11-10T09:55:00Z", finishedAt: "2026-11-10T09:55:01Z", status: "failed", durationMs: 500, summary: null, error: "boom" },
  ],
  logs: [
    { id: "l1", at: "2026-11-10T10:00:00Z", level: "info", message: "started", context: { a: 1 } },
  ],
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe("WorkerDetailPage", () => {
  it("renders header/status, settings form values, runs, logs, and back link", async () => {
    vi.mocked(adminGet).mockResolvedValue(baseDetail)

    render(await WorkerDetailPage({ params: Promise.resolve({ key: "p2p%3Ausdt" }) }))

    expect(screen.getByRole("heading", { name: "سعر P2P" })).toBeTruthy()
    expect(screen.getByText("p2p:usdt")).toBeTruthy()
    expect(screen.getByRole("link", { name: "الرجوع للعاملين" }).getAttribute("href")).toBe("/management/workers")
    expect(screen.getAllByText("مفعّل").length).toBeGreaterThan(0)
    expect(screen.getAllByText("ناجح").length).toBeGreaterThan(0)
    expect(screen.getByRole("button", { name: "تعديل العامل" })).toBeTruthy()

    const interval = screen.getByLabelText("الفاصل (ثانية)") as HTMLInputElement
    expect(interval.value).toBe("300")
    expect(interval.min).toBe("30")
    expect(interval.max).toBe("86400")
    expect((screen.getByLabelText("النافذة (ثانية)") as HTMLInputElement).value).toBe("86400")
    expect((screen.getByLabelText("الاحتفاظ (ثانية)") as HTMLInputElement).value).toBe("604800")
    expect((document.querySelector('input[name="key"]') as HTMLInputElement).value).toBe("p2p:usdt")

    expect(screen.getByText("النشاط")).toBeTruthy()
    expect(screen.getAllByText("boom").length).toBeGreaterThan(0)
    expect(screen.getByText("السجلات المعروضة تخص آخر تشغيل فقط.")).toBeTruthy()
    expect(screen.getAllByText("started").length).toBeGreaterThan(0)
    expect(screen.getAllByText("info").length).toBeGreaterThan(0)
  })

  it("renders empty logs state and stale badge when next run is in the past", async () => {
    vi.mocked(adminGet).mockResolvedValue({
      ...baseDetail,
      worker: { ...baseDetail.worker, lastStatus: "failed", lastError: "oops", nextRunAt: "2000-01-01T00:00:00Z", series: null },
      runs: baseDetail.runs,
      logs: [],
    })

    render(await WorkerDetailPage({ params: Promise.resolve({ key: "p2p:usdt" }) }))

    expect(screen.getByText("متأخر")).toBeTruthy()
    expect(screen.getByText(/آخر خطأ: oops/)).toBeTruthy()
    expect(screen.getByText("لا توجد سجلات تقنية لآخر تشغيل.")).toBeTruthy()
    expect(screen.queryByLabelText("النافذة (ثانية)")).toBeNull()
  })
})
