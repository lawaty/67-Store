// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { AdminAchievementDto } from "@/api/contracts"
import { AchievementListTable } from "./achievement-list-table"

const nav = vi.hoisted(() => ({ refresh: vi.fn() }))
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: nav.refresh }),
}))

vi.mock("@/app/submit-button", () => ({
  SubmitButton: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}))

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

const achievements: AdminAchievementDto[] = [
  {
    id: "a1",
    title: "أول طلب",
    description: "أكمل طلبك الأول",
    icon: "shield",
    color: "sky",
    type: "TOTAL_ORDERS",
    target: 1,
    active: true,
    sortOrder: 2,
  },
  {
    id: "a2",
    title: "عميل شهري",
    description: "",
    icon: "star",
    color: "amber",
    type: "ORDERS_PER_MONTH",
    target: 5,
    active: false,
    sortOrder: 1,
  },
  {
    id: "a3",
    title: "أسبوعي",
    description: "3 طلبات",
    icon: "bolt",
    color: "emerald",
    type: "ORDERS_PER_WEEK",
    target: 3,
    active: true,
    sortOrder: 3,
  },
]

describe("AchievementListTable", () => {
  it("renders rows", () => {
    render(<AchievementListTable achievements={achievements} />)
    expect(screen.getAllByText("أول طلب").length).toBeGreaterThan(0)
    expect(screen.getAllByText("عميل شهري").length).toBeGreaterThan(0)
    expect(screen.getAllByText("أسبوعي").length).toBeGreaterThan(0)
  })

  it("filters by title search", () => {
    render(<AchievementListTable achievements={achievements} />)
    const input = screen.getByPlaceholderText("بحث…") as HTMLInputElement
    fireEvent.change(input, { target: { value: "أول" } })
    expect(screen.getAllByText("أول طلب").length).toBeGreaterThan(0)
    expect(screen.queryByText("عميل شهري")).toBeNull()
    expect(screen.queryByText("أسبوعي")).toBeNull()
  })

  it("narrows by type filter", () => {
    render(<AchievementListTable achievements={achievements} />)
    const selects = screen.getAllByRole("combobox") as HTMLSelectElement[]
    const type = selects.find((s) => Array.from(s.options).some((o) => o.value === "ORDERS_PER_MONTH"))
    expect(type).toBeTruthy()
    fireEvent.change(type!, { target: { value: "ORDERS_PER_MONTH" } })
    expect(screen.queryByText("أول طلب")).toBeNull()
    expect(screen.getAllByText("عميل شهري").length).toBeGreaterThan(0)
    expect(screen.queryByText("أسبوعي")).toBeNull()
  })

  it("sorts by title when title header clicked", () => {
    render(<AchievementListTable achievements={achievements} />)
    const th = Array.from(document.querySelectorAll("th")).find((el) => el.textContent?.includes("العنوان"))!
    // initial sort title asc; click toggles to desc
    fireEvent.click(th)
    const titles = Array.from(document.querySelectorAll("tbody td:first-child"))
      .map((n) => n.textContent?.trim())
      .filter(Boolean)
    expect(titles[0]).toContain("عميل شهري")
  })

  it("renders mobile card content", () => {
    const { container } = render(<AchievementListTable achievements={achievements} />)
    expect(container.querySelector(".table-cards")).toBeTruthy()
    expect(container.querySelector(".table-desktop")).toBeTruthy()
    expect(container.querySelector(".table-cards")!.textContent).toContain("أول طلب")
  })
})
