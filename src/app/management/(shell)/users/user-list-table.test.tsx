// @vitest-environment jsdom
import React from "react"
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { AdminUserRowDto } from "@/api/contracts"

vi.mock("next/link", () => ({
  default: ({ href, children, className, ...props }: any) => (
    <a href={href} className={className} {...props}>
      {children}
    </a>
  ),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}))

vi.mock("./actions", () => ({ adjustWallet: vi.fn() }))
vi.mock("@/app/submit-button", () => ({
  SubmitButton: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}))

import { UserListTable } from "./user-list-table"

afterEach(() => cleanup())

const rows: AdminUserRowDto[] = [
  { id: "u1", clientId: "c1", username: "أحمد", email: "a@test.com", coinBalance: 100, createdAt: "2026-11-10T10:00:00Z" },
  { id: "u2", clientId: "c2", username: "محمد", email: "m@test.com", coinBalance: 50, createdAt: "2026-11-09T10:00:00Z" },
]

describe("UserListTable", () => {
  it("renders rows", () => {
    render(<UserListTable rows={rows} />)
    expect(screen.getAllByText("أحمد").length).toBeGreaterThan(0)
    expect(screen.getAllByText("محمد").length).toBeGreaterThan(0)
  })

  it("filters by search", () => {
    render(<UserListTable rows={rows} />)
    const input = screen.getByPlaceholderText("بحث…") as HTMLInputElement
    fireEvent.change(input, { target: { value: "أحمد" } })
    expect(screen.getAllByText("أحمد").length).toBeGreaterThan(0)
    const tbody = document.querySelector("tbody")!
    expect(tbody.textContent).not.toContain("محمد")
  })

  it("sorts by balance", () => {
    render(<UserListTable rows={rows} />)
    const th = Array.from(document.querySelectorAll("th")).find((el) => el.textContent?.includes("الرصيد"))!
    fireEvent.click(th)
    const balances = Array.from(document.querySelectorAll("tbody td:nth-child(2)"))
      .map((n) => n.textContent?.trim())
      .filter(Boolean)
    expect(balances[0]).toContain("50")
  })

  it("renders mobile cards", () => {
    const { container } = render(<UserListTable rows={rows} />)
    expect(container.querySelector(".table-cards")).toBeTruthy()
    expect(container.querySelector(".table-desktop")).toBeTruthy()
  })

  it("renders empty state", () => {
    const { container } = render(<UserListTable rows={[]} />)
    expect(container.textContent).toContain("مفيش حسابات بعد.")
  })
})
