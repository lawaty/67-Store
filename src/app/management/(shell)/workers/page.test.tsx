// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"

vi.mock("next/link", () => ({
  default: ({ href, children, className, ...props }: any) => (
    <a href={href} className={className} {...props}>
      {children}
    </a>
  ),
}))

vi.mock("@/frontend/admin", () => ({
  adminGet: vi.fn(),
}))

import { adminGet } from "@/frontend/admin"
import WorkersPage from "./page"

const workers = [
  {
    key: "catalogue-sync",
    label: "مزامنة الكتالوج",
    intervalSeconds: 3600,
    enabled: true,
    lastRunAt: "2026-11-10T10:00:00Z",
    lastStatus: "ok",
    lastDurationMs: 1250,
    lastError: null,
    nextRunAt: "2026-11-10T11:00:00Z",
    series: {
      key: "catalogue-sync",
      windowSeconds: 86400,
      retentionSeconds: 604800,
      enabled: true,
    },
  },
  {
    key: "p2p-rate",
    label: "سعر P2P",
    intervalSeconds: 300,
    enabled: true,
    lastRunAt: "2026-11-10T10:05:00Z",
    lastStatus: "failed",
    lastDurationMs: 500,
    lastError: "timeout while fetching offers from upstream provider",
    nextRunAt: "2026-11-10T10:10:00Z",
    series: null,
  },
  {
    key: "cleanup",
    label: "تنظيف",
    intervalSeconds: 60,
    enabled: false,
    lastRunAt: null,
    lastStatus: null,
    lastDurationMs: null,
    lastError: null,
    nextRunAt: null,
    series: null,
  },
]

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe("WorkersPage", () => {
  it("renders header, summary, worker rows/cards, statuses, intervals, series, and detail links", async () => {
    vi.mocked(adminGet).mockResolvedValue(workers)

    render(await WorkersPage())

    expect(screen.getByRole("heading", { name: "العاملون" })).toBeTruthy()
    expect(screen.getByText("حالة العاملين الدوريين وآخر تشغيلاتهم وإعدادات القياس.")).toBeTruthy()
    expect(screen.getByRole("link", { name: "تحديث" }).getAttribute("href")).toBe("/management/workers")

    expect(screen.getByText("الإجمالي")).toBeTruthy()
    expect(screen.getAllByText("3").length).toBeGreaterThan(0)
    expect(screen.getAllByText("مفعّل").length).toBeGreaterThan(0)
    expect(screen.getAllByText("2").length).toBeGreaterThan(0)
    expect(screen.getByText("فشل آخر تشغيل")).toBeTruthy()
    expect(screen.getAllByText("1").length).toBeGreaterThan(0)
    expect(screen.getByText("لم يعمل بعد")).toBeTruthy()

    expect(screen.getAllByText("مزامنة الكتالوج").length).toBeGreaterThan(0)
    expect(screen.getAllByText("catalogue-sync").length).toBeGreaterThan(0)
    expect(screen.getAllByText("سعر P2P").length).toBeGreaterThan(0)
    expect(screen.getAllByText("تنظيف").length).toBeGreaterThan(0)

    expect(screen.getAllByText("ناجح").length).toBeGreaterThan(0)
    expect(screen.getAllByText("فشل").length).toBeGreaterThan(0)
    expect(screen.getAllByText("لم يعمل").length).toBeGreaterThan(0)
    expect(screen.getAllByText("معطّل").length).toBeGreaterThan(0)

    // intervals/durations/series formatting
    expect(screen.getAllByText(/1 س/).length).toBeGreaterThan(0) // 3600s
    expect(screen.getAllByText(/5 د/).length).toBeGreaterThan(0) // 300s and series sample
    expect(screen.getAllByText(/1\.3 ث/).length).toBeGreaterThan(0) // 1250ms
    expect(screen.getAllByText(/نافذة 24 س/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/احتفاظ 168 س/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/مفعّلة/).length).toBeGreaterThan(0)

    expect(screen.getAllByText("timeout while fetching offers from upstream provider").length).toBeGreaterThan(0)

    for (const worker of workers) {
      const links = screen.getAllByRole("link", { name: `فتح تفاصيل ${worker.label}` })
      expect(links.length).toBeGreaterThanOrEqual(1)
      for (const link of links) {
        expect(link.getAttribute("href")).toBe(`/management/workers/${encodeURIComponent(worker.key)}`)
      }
    }
  })

  it("renders empty state when no workers", async () => {
    vi.mocked(adminGet).mockResolvedValue([])

    render(await WorkersPage())

    expect(screen.getByText("لا يوجد عاملون مسجّلون.")).toBeTruthy()
    expect(screen.queryByRole("table")).toBeNull()
  })
})
