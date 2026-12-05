// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { AdminWorkerRunDto } from "@/api/contracts"
import { WorkerRunsTable } from "./worker-runs-table"

vi.mock("next/link", () => ({
  default: ({ href, children, className, ...props }: any) => (
    <a href={href} className={className} {...props}>{children}</a>
  ),
}))

afterEach(() => cleanup())

const runs: AdminWorkerRunDto[] = [
  { id: "r1", startedAt: "2026-11-10T10:00:00Z", finishedAt: "2026-11-10T10:00:01Z", status: "ok", durationMs: 1250, summary: { count: 2 }, error: null },
  { id: "r2", startedAt: "2026-11-10T09:55:00Z", finishedAt: "2026-11-10T09:55:01Z", status: "failed", durationMs: 500, summary: null, error: "boom" },
]

describe("WorkerRunsTable", () => {
  it("renders rows", () => {
    render(<WorkerRunsTable runs={runs} />)
    expect(screen.getAllByText("boom").length).toBeGreaterThan(0)
    expect(screen.getAllByText("ناجح").length).toBeGreaterThan(0)
    expect(screen.getAllByText("فشل").length).toBeGreaterThan(0)
  })

  it("filters by search", () => {
    render(<WorkerRunsTable runs={runs} />)
    const input = screen.getByPlaceholderText("بحث…") as HTMLInputElement
    fireEvent.change(input, { target: { value: "boom" } })
    expect(screen.getAllByText("boom").length).toBeGreaterThan(0)
    const tbody = document.querySelector("tbody")!
    expect(tbody.textContent).not.toContain("count")
  })

  it("narrows by status filter", () => {
    render(<WorkerRunsTable runs={runs} />)
    const selects = screen.getAllByRole("combobox") as HTMLSelectElement[]
    const statusFilter = selects.find((s) => Array.from(s.options).some((o) => o.value === "failed"))
    expect(statusFilter).toBeTruthy()
    fireEvent.change(statusFilter!, { target: { value: "failed" } })
    const tbody = document.querySelector("tbody")!
    expect(tbody.textContent).toContain("boom")
    expect(tbody.textContent).not.toContain("ناجح")
  })

  it("sorts by duration when header clicked", () => {
    render(<WorkerRunsTable runs={runs} />)
    const th = Array.from(document.querySelectorAll("th")).find((el) => el.textContent?.includes("المدة"))!.closest("th")!
    // initial desc by start; click duration => asc (500 then 1250)
    fireEvent.click(th)
    const durations = Array.from(document.querySelectorAll("tbody td:nth-child(4)"))
      .map((n) => n.textContent?.trim())
      .filter(Boolean)
    expect(durations[0]).toContain("500 مللي")
  })

  it("renders mobile cards", () => {
    const { container } = render(<WorkerRunsTable runs={runs} />)
    expect(container.querySelector(".table-cards")).toBeTruthy()
    expect(container.querySelector(".table-desktop")).toBeTruthy()
  })

  it("renders empty state", () => {
    const { container } = render(<WorkerRunsTable runs={[]} />)
    expect(container.textContent).toContain("لا توجد تشغيلات مسجّلة.")
  })
})
