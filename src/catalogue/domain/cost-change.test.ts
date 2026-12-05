import { describe, expect, it } from "vitest"
import { costChange } from "./cost-change"

describe("costChange", () => {
  it("raw basis when both samples have amountValue", () => {
    expect(costChange({ amountValue: 1_000, costValue: 0 }, { amountValue: 990, costValue: 0 })).toEqual({
      basis: "raw",
      percent: 101,
      deltaValue: 10,
    })
  })

  it("raw basis with negative delta", () => {
    expect(costChange({ amountValue: 1_000, costValue: 0 }, { amountValue: 1_010, costValue: 0 })).toEqual({
      basis: "raw",
      percent: -99,
      deltaValue: -10,
    })
  })

  it("rounded basis when both samples lack amountValue", () => {
    expect(costChange({ amountValue: null, costValue: 100 }, { amountValue: null, costValue: 99 })).toEqual({
      basis: "rounded",
      percent: 101,
      deltaValue: 1,
    })
  })

  it("mixed raw/legacy falls back to costValue for both sides", () => {
    expect(costChange({ amountValue: 2_203, costValue: 221 }, { amountValue: null, costValue: 220 })).toEqual({
      basis: "rounded",
      percent: 45,
      deltaValue: 1,
    })
  })

  it("mixed legacy/raw falls back to costValue for both sides", () => {
    expect(costChange({ amountValue: null, costValue: 221 }, { amountValue: 2_200, costValue: 220 })).toEqual({
      basis: "rounded",
      percent: 45,
      deltaValue: 1,
    })
  })

  it("returns null when previous is undefined", () => {
    expect(costChange({ amountValue: 1_000, costValue: 0 }, undefined)).toBeNull()
  })

  it("returns null when previous is zero on the raw basis", () => {
    expect(costChange({ amountValue: 1_000, costValue: 0 }, { amountValue: 0, costValue: 100 })).toBeNull()
  })

  it("returns null when previous is zero on the rounded basis", () => {
    expect(costChange({ amountValue: null, costValue: 100 }, { amountValue: null, costValue: 0 })).toBeNull()
  })

  it("equal samples give zero percent and zero delta with basis preserved", () => {
    expect(costChange({ amountValue: 1_000, costValue: 100 }, { amountValue: 1_000, costValue: 100 })).toEqual({
      basis: "raw",
      percent: 0,
      deltaValue: 0,
    })
    expect(costChange({ amountValue: null, costValue: 100 }, { amountValue: null, costValue: 100 })).toEqual({
      basis: "rounded",
      percent: 0,
      deltaValue: 0,
    })
  })
})
