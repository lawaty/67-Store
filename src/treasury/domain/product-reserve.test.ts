import { describe, expect, it } from "vitest"

import {
  allocateOrderEarnings,
  defaultReserveCeilingValue,
  manualReserveAdjust,
  productReserveMovement,
  reserveBucketBalanceValue,
  reserveBucketSnapshot,
  reserveOverflowTotalValue,
  resolveReserveCeilingValue,
} from "./product-reserve"

function movement(overrides: Partial<Parameters<typeof productReserveMovement>[0]> = {}) {
  return productReserveMovement({
    id: "m-1",
    productId: "p-1",
    orderId: null,
    kind: "RESERVE_IN",
    value: 100,
    currency: "USD",
    note: null,
    actor: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  })
}

describe("defaultReserveCeilingValue", () => {
  it("returns 2× cost", () => {
    expect(defaultReserveCeilingValue(1500)).toBe(3000)
    expect(defaultReserveCeilingValue(0)).toBe(0)
  })

  it("rejects negative or unsafe cost", () => {
    expect(() => defaultReserveCeilingValue(-1)).toThrow(RangeError)
    expect(() => defaultReserveCeilingValue(1.5)).toThrow(RangeError)
    expect(() => defaultReserveCeilingValue(Number.MAX_SAFE_INTEGER)).toThrow(RangeError)
  })
})

describe("resolveReserveCeilingValue", () => {
  it("uses explicit ceiling when provided", () => {
    expect(resolveReserveCeilingValue({ explicitCeilingValue: 500, costValue: 1000 })).toBe(500)
    expect(resolveReserveCeilingValue({ explicitCeilingValue: 0, costValue: 1000 })).toBe(0)
  })

  it("falls back to 2× cost when explicit is null", () => {
    expect(resolveReserveCeilingValue({ explicitCeilingValue: null, costValue: 700 })).toBe(1400)
  })

  it("rejects invalid explicit ceiling", () => {
    expect(() => resolveReserveCeilingValue({ explicitCeilingValue: -1, costValue: 100 })).toThrow(RangeError)
  })
})

describe("reserveBucketBalanceValue", () => {
  it("sums RESERVE_IN minus RESERVE_RELEASE and ignores PROFIT_OVERFLOW", () => {
    const balance = reserveBucketBalanceValue([
      movement({ id: "m-1", kind: "RESERVE_IN", value: 400 }),
      movement({ id: "m-2", kind: "RESERVE_IN", value: 100 }),
      movement({ id: "m-3", kind: "RESERVE_RELEASE", value: 150 }),
      movement({ id: "m-4", kind: "PROFIT_OVERFLOW", value: 999, orderId: "o-1" }),
    ])
    expect(balance).toBe(350)
  })

  it("rejects a negative result", () => {
    expect(() =>
      reserveBucketBalanceValue([
        movement({ id: "m-1", kind: "RESERVE_IN", value: 100 }),
        movement({ id: "m-2", kind: "RESERVE_RELEASE", value: 150 }),
      ]),
    ).toThrow(RangeError)
  })
})

describe("reserveOverflowTotalValue", () => {
  it("sums overflow values and returns 0 when none", () => {
    expect(reserveOverflowTotalValue([])).toBe(0)
    expect(
      reserveOverflowTotalValue([
        movement({ id: "m-1", kind: "PROFIT_OVERFLOW", value: 50, orderId: "o-1" }),
        movement({ id: "m-2", kind: "RESERVE_IN", value: 200 }),
        movement({ id: "m-3", kind: "PROFIT_OVERFLOW", value: 30, orderId: "o-2" }),
      ]),
    ).toBe(80)
  })
})

describe("allocateOrderEarnings", () => {
  it("reserves fully when under ceiling and headroom", () => {
    expect(
      allocateOrderEarnings({
        reserveShareValue: 300,
        bucketBalanceValue: 100,
        ceilingValue: 1000,
        liquidityHeadroomValue: 1000,
      }),
    ).toEqual({ toReserveValue: 300, overflowValue: 0 })
  })

  it("is bound by ceiling with overflow remainder", () => {
    expect(
      allocateOrderEarnings({
        reserveShareValue: 500,
        bucketBalanceValue: 800,
        ceilingValue: 1000,
        liquidityHeadroomValue: 1000,
      }),
    ).toEqual({ toReserveValue: 200, overflowValue: 300 })
  })

  it("is bound by liquidity headroom", () => {
    expect(
      allocateOrderEarnings({
        reserveShareValue: 500,
        bucketBalanceValue: 0,
        ceilingValue: 1000,
        liquidityHeadroomValue: 120,
      }),
    ).toEqual({ toReserveValue: 120, overflowValue: 380 })
  })

  it("clamps negative headroom to zero for positive reserve", () => {
    expect(
      allocateOrderEarnings({
        reserveShareValue: 500,
        bucketBalanceValue: 0,
        ceilingValue: 1000,
        liquidityHeadroomValue: -50,
      }),
    ).toEqual({ toReserveValue: 0, overflowValue: 500 })
  })

  it("handles zero reserve share", () => {
    expect(
      allocateOrderEarnings({
        reserveShareValue: 0,
        bucketBalanceValue: 200,
        ceilingValue: 1000,
        liquidityHeadroomValue: 1000,
      }),
    ).toEqual({ toReserveValue: 0, overflowValue: 0 })
  })

  it("releases from bucket on negative reserve share, clamped at zero", () => {
    expect(
      allocateOrderEarnings({
        reserveShareValue: -300,
        bucketBalanceValue: 500,
        ceilingValue: 1000,
        liquidityHeadroomValue: 0,
      }),
    ).toEqual({ toReserveValue: -300, overflowValue: 0 })

    expect(
      allocateOrderEarnings({
        reserveShareValue: -700,
        bucketBalanceValue: 500,
        ceilingValue: 1000,
        liquidityHeadroomValue: 0,
      }),
    ).toEqual({ toReserveValue: -500, overflowValue: 0 })
  })

  it("negative reserve with empty bucket yields 0 and no overflow", () => {
    expect(
      allocateOrderEarnings({
        reserveShareValue: -200,
        bucketBalanceValue: 0,
        ceilingValue: 1000,
        liquidityHeadroomValue: 1000,
      }),
    ).toEqual({ toReserveValue: 0, overflowValue: 0 })
  })
})

describe("manualReserveAdjust", () => {
  it("reserve is limited by room (ceiling) and headroom", () => {
    expect(
      manualReserveAdjust({
        action: "reserve",
        value: 500,
        bucketBalanceValue: 800,
        ceilingValue: 1000,
        liquidityHeadroomValue: 1000,
      }),
    ).toEqual({ appliedValue: 200, rejectedValue: 300 })

    expect(
      manualReserveAdjust({
        action: "reserve",
        value: 500,
        bucketBalanceValue: 0,
        ceilingValue: 1000,
        liquidityHeadroomValue: 150,
      }),
    ).toEqual({ appliedValue: 150, rejectedValue: 350 })
  })

  it("release is limited to balance and reports rejected remainder", () => {
    expect(
      manualReserveAdjust({
        action: "release",
        value: 300,
        bucketBalanceValue: 500,
        ceilingValue: 1000,
        liquidityHeadroomValue: 0,
      }),
    ).toEqual({ appliedValue: 300, rejectedValue: 0 })

    expect(
      manualReserveAdjust({
        action: "release",
        value: 700,
        bucketBalanceValue: 500,
        ceilingValue: 1000,
        liquidityHeadroomValue: 0,
      }),
    ).toEqual({ appliedValue: 500, rejectedValue: 200 })
  })
})

describe("reserveBucketSnapshot", () => {
  it("computes headroom", () => {
    expect(reserveBucketSnapshot({ balanceValue: 300, ceilingValue: 1000 })).toEqual({
      balanceValue: 300,
      ceilingValue: 1000,
      headroomValue: 700,
    })
    expect(reserveBucketSnapshot({ balanceValue: 1200, ceilingValue: 1000 })).toEqual({
      balanceValue: 1200,
      ceilingValue: 1000,
      headroomValue: 0,
    })
  })
})

describe("validation", () => {
  it("rejects blank ids/product/currency/createdAt", () => {
    expect(() => movement({ id: "" })).toThrow(RangeError)
    expect(() => movement({ productId: " " })).toThrow(RangeError)
    expect(() => movement({ currency: "" })).toThrow(RangeError)
    expect(() => movement({ createdAt: "" })).toThrow(RangeError)
  })

  it("rejects zero/negative/non-integer/unsafe value", () => {
    expect(() => movement({ value: 0 })).toThrow(RangeError)
    expect(() => movement({ value: -5 })).toThrow(RangeError)
    expect(() => movement({ value: 1.2 })).toThrow(RangeError)
    expect(() => movement({ value: Number.MAX_SAFE_INTEGER + 1 })).toThrow(RangeError)
  })

  it("rejects bad kind", () => {
    expect(() => movement({ kind: "NOPE" as any })).toThrow(RangeError)
  })

  it("requires orderId for PROFIT_OVERFLOW", () => {
    expect(() => movement({ kind: "PROFIT_OVERFLOW", orderId: null })).toThrow(RangeError)
    expect(() => movement({ kind: "PROFIT_OVERFLOW", orderId: " " })).toThrow(RangeError)
    expect(movement({ kind: "PROFIT_OVERFLOW", orderId: "o-1" }).orderId).toBe("o-1")
  })

  it("rejects unsafe integers in allocation/adjust/snapshot inputs", () => {
    expect(() =>
      allocateOrderEarnings({
        reserveShareValue: 1.1,
        bucketBalanceValue: 0,
        ceilingValue: 0,
        liquidityHeadroomValue: 0,
      }),
    ).toThrow(RangeError)
    expect(() =>
      manualReserveAdjust({
        action: "reserve",
        value: 0,
        bucketBalanceValue: 0,
        ceilingValue: 0,
        liquidityHeadroomValue: 0,
      }),
    ).toThrow(RangeError)
    expect(() => reserveBucketSnapshot({ balanceValue: -1, ceilingValue: 0 })).toThrow(RangeError)
    expect(() => reserveBucketSnapshot({ balanceValue: 0, ceilingValue: 1.5 })).toThrow(RangeError)
  })
})
