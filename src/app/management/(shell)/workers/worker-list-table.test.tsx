// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { AdminWorkerDto } from "@/api/contracts"
import { WorkerListTable } from "./worker-list-table"

vi.mock("next/link", () => ({
  default: ({ href, children, className, ...props }: any) => (
    <a href={href} className={className} {...props}>{children}</a>
  ),
}))

afterEach(() => cleanup())

function makeWorker(overrides: Partial<AdminWorkerDto> & { key: string; label: string }): AdminWorkerDto {
  return {
    key: overrides.key,
    label: overrides.label,
    intervalSeconds: overrides.intervalSeconds ?? 300,
    enabled: overrides.enabled ?? true,
    lastRunAt: Object.prototype.hasOwnProperty.call(overrides, "lastRunAt") ? (overrides.lastRunAt as string | null) : "2026-11-10T10:00:00Z",
    lastStatus: Object.prototype.hasOwnProperty.call(overrides, "lastStatus") ? (overrides.lastStatus as string | null) : "ok",
    lastDurationMs: Object.prototype.hasOwnProperty.call(overrides, "lastDurationMs") ? (overrides.lastDurationMs as number | null) : 1250,
    lastError: Object.prototype.hasOwnProperty.call(overrides, "lastError") ? (overrides.lastError as string | null) : null,
    nextRunAt: Object.prototype.hasOwnProperty.call(overrides, "nextRunAt") ? (overrides.nextRunAt as string | null) : "2026-11-10T11:00:00Z",
    series: Object.prototype.hasOwnProperty.call(overrides, "series") ? (overrides.series as AdminWorkerDto["series"]) : null,
  }
}

const workers: AdminWorkerDto[] = [
  makeWorker({ key: "catalogue-sync", label: "مزامنة الكتالوج", enabled: true, lastStatus: "ok", lastError: null, intervalSeconds: 3600 }),
  makeWorker({ key: "p2p-rate", label: "سعر P2P", enabled: true, lastStatus: "failed", lastError: "timeout while fetching offers", intervalSeconds: 300 }),
  makeWorker({ key: "cleanup", label: "تنظيف", enabled: false, lastStatus: null, lastRunAt: null, nextRunAt: null, lastDurationMs: null, intervalSeconds: 60 }),
]

describe("WorkerListTable", () => {
  it("renders rows and detail links", () => {
    render(<WorkerListTable workers={workers} />)
    expect(screen.getAllByText("مزامنة الكتالوج").length).toBeGreaterThan(0)
    expect(screen.getAllByText("سعر P2P").length).toBeGreaterThan(0)
    expect(screen.getAllByText("تنظيف").length).toBeGreaterThan(0)
    const links = screen.getAllByRole("link", { name: "فتح تفاصيل مزامنة الكتالوج" })
    expect(links.length).toBeGreaterThan(0)
    expect(links[0].getAttribute("href")).toBe("/management/workers/catalogue-sync")
  })

  it("filters by search", () => {
    render(<WorkerListTable workers={workers} />)
    const input = screen.getByPlaceholderText("بحث…") as HTMLInputElement
    fireEvent.change(input, { target: { value: "P2P" } })
    expect(screen.getAllByText("سعر P2P").length).toBeGreaterThan(0)
    expect(screen.queryByText("مزامنة الكتالوج")).toBeNull()
    expect(screen.queryByText("تنظيف")).toBeNull()
  })

  it("narrows by status filter", () => {
    render(<WorkerListTable workers={workers} />)
    const selects = screen.getAllByRole("combobox") as HTMLSelectElement[]
    const statusFilter = selects.find((s) => Array.from(s.options).some((o) => o.value === "disabled"))
    expect(statusFilter).toBeTruthy()
    fireEvent.change(statusFilter!, { target: { value: "disabled" } })
    expect(screen.queryByText("مزامنة الكتالوج")).toBeNull()
    expect(screen.getAllByText("تنظيف").length).toBeGreaterThan(0)
  })

  it("sorts by interval when header clicked", () => {
    render(<WorkerListTable workers={workers} />)
    const th = Array.from(document.querySelectorAll("th")).find((el) => el.textContent?.includes("الفاصل"))!.closest("th")!
    fireEvent.click(th)
    const intervals = Array.from(document.querySelectorAll("tbody td:nth-child(5)"))
      .map((n) => n.textContent?.trim())
      .filter(Boolean)
    expect(intervals[0]).toContain("1 د")
  })

  it("renders mobile cards", () => {
    const { container } = render(<WorkerListTable workers={workers} />)
    expect(container.querySelector(".table-cards")).toBeTruthy()
    expect(container.querySelector(".table-desktop")).toBeTruthy()
    expect(container.querySelector(".table-cards")!.textContent).toContain("مزامنة الكتالوج")
  })

  it("renders empty state", () => {
    const { container } = render(<WorkerListTable workers={[]} />)
    expect(container.textContent).toContain("لا يوجد عاملون مسجّلون.")
  })
})
