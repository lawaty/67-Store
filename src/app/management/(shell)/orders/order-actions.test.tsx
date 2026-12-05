// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from "vitest"
import { render, cleanup } from "@testing-library/react"

vi.mock("./actions", () => ({ applyOrderAction: vi.fn() }))

import { OrderActions } from "./order-actions"

afterEach(() => {
  cleanup()
})

describe("OrderActions", () => {
  it("shows both confirm-payment and expire for AWAITING_PAYMENT + MANUAL", () => {
    const { getByText } = render(<OrderActions id="o1" status="AWAITING_PAYMENT" source="MANUAL" />)
    expect(getByText("تأكيد الدفع")).toBeTruthy()
    expect(getByText("تحديد كمنتهي")).toBeTruthy()
  })

  it("shows only expire for AWAITING_PAYMENT + STOREFRONT", () => {
    const { getByText, queryByText } = render(<OrderActions id="o2" status="AWAITING_PAYMENT" source="STOREFRONT" />)
    expect(getByText("تحديد كمنتهي")).toBeTruthy()
    expect(queryByText("تأكيد الدفع")).toBeNull()
  })

  it("shows only fulfil for PAID", () => {
    const { getByText, queryByText } = render(<OrderActions id="o3" status="PAID" source="STOREFRONT" />)
    expect(getByText("تنفيذ الطلب")).toBeTruthy()
    expect(queryByText("تحديد كمنتهي")).toBeNull()
  })

  it("shows only sync for FULFILLING", () => {
    const { getByText, queryByText } = render(<OrderActions id="o4" status="FULFILLING" source="STOREFRONT" />)
    expect(getByText("مزامنة الحالة")).toBeTruthy()
    expect(queryByText("تنفيذ الطلب")).toBeNull()
  })

  it("shows only refund for FAILED", () => {
    const { getByText, queryByText } = render(<OrderActions id="o5" status="FAILED" source="STOREFRONT" />)
    expect(getByText("استرداد")).toBeTruthy()
    expect(queryByText("مزامنة الحالة")).toBeNull()
  })

  it("shows no action buttons for DELIVERED/EXPIRED/REFUNDED", () => {
    const delivered = render(<OrderActions id="o6" status="DELIVERED" source="STOREFRONT" />)
    expect(delivered.queryByRole("button")).toBeNull()
    delivered.unmount()

    const expired = render(<OrderActions id="o7" status="EXPIRED" source="MANUAL" />)
    expect(expired.queryByRole("button")).toBeNull()
    expired.unmount()

    const refunded = render(<OrderActions id="o8" status="REFUNDED" source="MANUAL" />)
    expect(refunded.queryByRole("button")).toBeNull()
  })
})
