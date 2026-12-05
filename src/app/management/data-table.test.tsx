// @vitest-environment jsdom
import React from "react"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import { DataTable } from "./data-table"

afterEach(() => cleanup())

type Row = { id: string; name: string; status: string; count: number }

const rows: Row[] = [
  { id: "1", name: "Alpha", status: "active", count: 3 },
  { id: "2", name: "Beta", status: "inactive", count: 1 },
  { id: "3", name: "Gamma", status: "active", count: 2 },
]

const columns = [
  { key: "name", header: "Name", sortValue: (r: Row) => r.name },
  { key: "status", header: "Status" },
  { key: "count", header: "Count", sortValue: (r: Row) => r.count, align: "end" as const },
]

describe("DataTable", () => {
  it("renders headers and rows from plain arrays", () => {
    const { container } = render(
      <DataTable columns={columns} rows={rows} getRowKey={(r) => r.id} />,
    )
    expect(container.textContent).toContain("Name")
    expect(container.textContent).toContain("Alpha")
    expect(container.textContent).toContain("Beta")
    expect(container.textContent).toContain("Gamma")
    expect(container.querySelectorAll("tbody tr")).toHaveLength(3)
  })

  it("search box filters rows client-side", () => {
    render(
      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(r) => r.id}
        searchValue={(r) => r.name}
      />,
    )
    const input = screen.getByPlaceholderText("بحث…") as HTMLInputElement
    fireEvent.change(input, { target: { value: "alp" } })
    expect(screen.queryByText("Beta")).toBeNull()
    expect(screen.getByText("Alpha")).toBeTruthy()
  })

  it("clicking a sortable header sorts asc then desc", () => {
    render(
      <DataTable columns={columns} rows={rows} getRowKey={(r) => r.id} />,
    )
    const th = screen.getByText("Name").closest("th")!
    fireEvent.click(th)
    let names = Array.from(document.querySelectorAll("tbody td:first-child")).map((n) => n.textContent)
    expect(names).toEqual(["Alpha", "Beta", "Gamma"])
    fireEvent.click(th)
    names = Array.from(document.querySelectorAll("tbody td:first-child")).map((n) => n.textContent)
    expect(names).toEqual(["Gamma", "Beta", "Alpha"])
  })

  it("filter select narrows rows; combined with search", () => {
    const filters = [
      {
        id: "status",
        label: "Status",
        options: [
          { value: "active", label: "Active" },
          { value: "inactive", label: "Inactive" },
        ],
        predicate: (r: Row, v: string) => r.status === v,
      },
    ]
    render(
      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(r) => r.id}
        searchValue={(r) => r.name}
        filters={filters}
      />,
    )
    const select = screen.getByRole("combobox") as HTMLSelectElement
    fireEvent.change(select, { target: { value: "active" } })
    expect(screen.queryByText("Beta")).toBeNull()
    const input = screen.getByPlaceholderText("بحث…") as HTMLInputElement
    fireEvent.change(input, { target: { value: "gam" } })
    expect(screen.getByText("Gamma")).toBeTruthy()
    expect(screen.queryByText("Alpha")).toBeNull()
  })

  it("pagination slices rows and prev/next work; page resets on new search", () => {
    const many: Row[] = Array.from({ length: 5 }, (_, i) => ({
      id: String(i + 1),
      name: `Row ${i + 1}`,
      status: "active",
      count: i + 1,
    }))
    render(
      <DataTable
        columns={[{ key: "name", header: "Name" }]}
        rows={many}
        getRowKey={(r) => r.id}
        searchValue={(r) => r.name}
        pageSize={2}
      />,
    )
    expect(screen.getByText("Row 1")).toBeTruthy()
    expect(screen.queryByText("Row 3")).toBeNull()
    const next = screen.getByRole("button", { name: "التالي" })
    fireEvent.click(next)
    expect(screen.getByText("Row 3")).toBeTruthy()
    const input = screen.getByPlaceholderText("بحث…") as HTMLInputElement
    fireEvent.change(input, { target: { value: "Row 1" } })
    expect(screen.getByText("Row 1")).toBeTruthy()
  })

  it("empty message when no rows match", () => {
    const { container } = render(
      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(r) => r.id}
        searchValue={(r) => r.name}
        emptyMessage="لا توجد نتائج."
      />,
    )
    const input = screen.getByPlaceholderText("بحث…") as HTMLInputElement
    fireEvent.change(input, { target: { value: "zzzz" } })
    expect(container.textContent).toContain("لا توجد نتائج.")
  })

  it("renderCard produces .table-cards content alongside .table-desktop", () => {
    const { container } = render(
      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(r) => r.id}
        renderCard={(r) => <div className="card">{r.name}</div>}
      />,
    )
    expect(container.querySelector(".table-desktop")).toBeTruthy()
    expect(container.querySelector(".table-cards")).toBeTruthy()
    expect(container.querySelector(".table-cards")!.textContent).toContain("Alpha")
  })

  it("without renderCard renders table in an overflow-x-auto wrapper and no .table-desktop", () => {
    const { container } = render(
      <DataTable columns={columns} rows={rows} getRowKey={(r) => r.id} />,
    )
    expect(container.querySelector(".table-desktop")).toBeNull()
    const wrapper = container.querySelector(".overflow-x-auto")
    expect(wrapper).toBeTruthy()
    expect(wrapper!.querySelector("table")).toBeTruthy()
  })

  it("toolbar keeps search and filters on one non-wrapping row", () => {
    const filters = [
      {
        id: "status",
        label: "Status",
        options: [{ value: "active", label: "Active" }],
        predicate: (r: Row, v: string) => r.status === v,
      },
      {
        id: "count",
        label: "Count",
        options: [{ value: "1", label: "One" }],
        predicate: (r: Row, v: string) => String(r.count) === v,
      },
    ]
    render(
      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(r) => r.id}
        searchValue={(r) => r.name}
        filters={filters}
      />,
    )
    const input = screen.getByPlaceholderText("بحث…") as HTMLInputElement
    const toolbar = input.parentElement!
    expect(toolbar.className).toContain("flex")
    expect(toolbar.className).toContain("overflow-x-auto")
    expect(toolbar.className).not.toContain("flex-wrap")
  })

  it("renders an optional header bar with title, description and actions", () => {
    render(
      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(r) => r.id}
        title="المنتجات"
        description="قائمة كل المنتجات."
        headerActions={<button type="button">إضافة</button>}
      />,
    )
    expect(screen.getByRole("heading", { name: "المنتجات" })).toBeTruthy()
    expect(screen.getByText("قائمة كل المنتجات.")).toBeTruthy()
    expect(screen.getByRole("button", { name: "إضافة" })).toBeTruthy()
  })

  it("omits the header bar when no title, description or actions are given", () => {
    const { container } = render(
      <DataTable columns={columns} rows={rows} getRowKey={(r) => r.id} />,
    )
    expect(container.querySelector("h2")).toBeNull()
  })

  it("uses one consistent gap and adds no forced top margin", () => {
    const { container } = render(
      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(r) => r.id}
        searchValue={(r) => r.name}
        title="Title"
      />,
    )
    const root = container.firstElementChild as HTMLElement
    expect(root.className).toContain("flex")
    expect(root.className).toContain("flex-col")
    expect(root.className).toContain("gap-4")
    expect(root.className).not.toContain("mt-")
    const toolbar = screen.getByPlaceholderText("بحث…").parentElement as HTMLElement
    expect(toolbar.className).not.toContain("mb-4")
    const tableWrapper = container.querySelector(".overflow-x-auto") as HTMLElement
    expect(tableWrapper.className).not.toContain("mt-4")
  })

  it("merges a caller className onto the outer wrapper", () => {
    const { container } = render(
      <DataTable columns={columns} rows={rows} getRowKey={(r) => r.id} className="mt-4" />,
    )
    const root = container.firstElementChild as HTMLElement
    expect(root.className).toContain("mt-4")
  })
})
