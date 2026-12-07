import { describe, expect, it } from "vitest"
import { money } from "@/shared/money"
import { payment } from "./payment"

describe("payment", () => {
  it("builds an order payment with every field", () => {
    const p = payment({
      id: "p1",
      orderId: "o1",
      provider: "CUSTOM",
      providerReference: "ref1",
      amount: money(1000, "USD"),
      status: "PENDING",
    })
    expect(p.id).toBe("p1")
    expect(p.orderId).toBe("o1")
    expect(p.checkoutId).toBeUndefined()
    expect(p.provider).toBe("CUSTOM")
    expect(p.providerReference).toBe("ref1")
    expect(p.amount).toEqual(money(1000, "USD"))
    expect(p.status).toBe("PENDING")
  })

  it("builds a checkout payment", () => {
    const p = payment({
      id: "p1",
      checkoutId: "chk1",
      provider: "CUSTOM",
      providerReference: "ref1",
      amount: money(1000, "USD"),
      status: "PENDING",
    })
    expect(p.orderId).toBeUndefined()
    expect(p.checkoutId).toBe("chk1")
  })

  it("trims the three strings", () => {
    const p = payment({
      id: " p1 ",
      orderId: " o1 ",
      provider: "CUSTOM",
      providerReference: " ref1 ",
      amount: money(500, "EGP"),
      status: "PAID",
    })
    expect(p.id).toBe("p1")
    expect(p.orderId).toBe("o1")
    expect(p.providerReference).toBe("ref1")
  })

  it("throws RangeError for a blank id, orderId, checkoutId and providerReference", () => {
    expect(() =>
      payment({
        id: "   ",
        orderId: "o1",
        provider: "CUSTOM",
        providerReference: "ref1",
        amount: money(1, "USD"),
        status: "PENDING",
      })
    ).toThrow(RangeError)

    expect(() =>
      payment({
        id: "p1",
        orderId: "   ",
        provider: "CUSTOM",
        providerReference: "ref1",
        amount: money(1, "USD"),
        status: "PENDING",
      })
    ).toThrow(RangeError)

    expect(() =>
      payment({
        id: "p1",
        checkoutId: "   ",
        provider: "CUSTOM",
        providerReference: "ref1",
        amount: money(1, "USD"),
        status: "PENDING",
      })
    ).toThrow(RangeError)

    expect(() =>
      payment({
        id: "p1",
        orderId: "o1",
        provider: "CUSTOM",
        providerReference: "   ",
        amount: money(1, "USD"),
        status: "PENDING",
      })
    ).toThrow(RangeError)
  })

  it("throws when both or neither owner is set", () => {
    expect(() =>
      payment({
        id: "p1",
        orderId: "o1",
        checkoutId: "chk1",
        provider: "CUSTOM",
        providerReference: "ref1",
        amount: money(1, "USD"),
        status: "PENDING",
      })
    ).toThrow(RangeError)

    expect(() =>
      payment({
        id: "p1",
        provider: "CUSTOM",
        providerReference: "ref1",
        amount: money(1, "USD"),
        status: "PENDING",
      })
    ).toThrow(RangeError)
  })

  it("returns a frozen object", () => {
    const p = payment({
      id: "p1",
      orderId: "o1",
      provider: "CUSTOM",
      providerReference: "ref1",
      amount: money(1000, "USD"),
      status: "PENDING",
    })
    expect(Object.isFrozen(p)).toBe(true)
  })
})
