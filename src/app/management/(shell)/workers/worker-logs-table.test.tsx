// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { AdminWorkerLogDto } from "@/api/contracts"
import { WorkerLogsTable } from "./worker-logs-table"

vi.mock("next/link", () => ({
  default: ({ href, children, className, ...props }: any) => (
    <a href={href} className={className} {...props}>{children}</a>
  ),
}))

afterEach(() => cleanup())

const logs: AdminWorkerLogDto[] = [
  { id: "l1", at: "2026-11-10T10:00:00Z", level: "info", message: "started", context: { a: 1 } },
  { id: "l2", at: "2026-11-10T09:59:00Z", level: "error", message: "boom", context: null },
]

describe("WorkerLogsTable", () => {
  it("renders rows", () => {
    render(<WorkerLogsTable logs={logs} />)
    expect(screen.getAllByText("started").length).toBeGreaterThan(0)
    expect(screen.getAllByText("boom").length).toBeGreaterThan(0)
    expect(screen.getAllByText("info").length).toBeGreaterThan(0)
  })

  it("filters by search", () => {
    render(<WorkerLogsTable logs={logs} />)
    const input = screen.getByPlaceholderText("بحث…") as HTMLInputElement
    fireEvent.change(input, { target: { value: "boom" } })
    expect(screen.getAllByText("boom").length).toBeGreaterThan(0)
    expect(screen.queryByText("started")).toBeNull()
  })

  it("narrows by level filter", () => {
    render(<WorkerLogsTable logs={logs} />)
    const selects = screen.getAllByRole("combobox") as HTMLSelectElement[]
    const levelFilter = selects.find((s) => Array.from(s.options).some((o) => o.value === "error"))
    expect(levelFilter).toBeTruthy()
    fireEvent.change(levelFilter!, { target: { value: "error" } })
    const tbody = document.querySelector("tbody")!
    expect(tbody.textContent).toContain("boom")
    expect(tbody.textContent).not.toContain("started")
  })

  it("sorts by time when header clicked", () => {
    render(<WorkerLogsTable logs={logs} />)
    const th = Array.from(document.querySelectorAll("th")).find((el) => el.textContent?.includes("الوقت"))!.closest("th")!
    // initial desc by time; click => asc (older first)
    fireEvent.click(th)
    const firstRow = document.querySelector("tbody tr")!
    expect(firstRow.textContent).toContain("boom")
  })

  it("renders mobile cards", () => {
    const { container } = render(<WorkerLogsTable logs={logs} />)
    expect(container.querySelector(".table-cards")).toBeTruthy()
    expect(container.querySelector(".table-desktop")).toBeTruthy()
  })

  it("renders empty state", () => {
    const { container } = render(<WorkerLogsTable logs={[]} />)
    expect(container.textContent).toContain("لا توجد سجلات تقنية لآخر تشغيل.")
  })
})
