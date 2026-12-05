import { describe, expect, test } from "vitest"
import { parseProductActivityKind } from "./product-activity"

describe("parseProductActivityKind", () => {
  test("accepts valid kinds", () => {
    expect(parseProductActivityKind("AVAILABLE")).toBe("AVAILABLE")
    expect(parseProductActivityKind("UNAVAILABLE")).toBe("UNAVAILABLE")
    expect(parseProductActivityKind("CEILING_SET")).toBe("CEILING_SET")
    expect(parseProductActivityKind("CEILING_RESET")).toBe("CEILING_RESET")
    expect(parseProductActivityKind("PRICE_PUBLISHED")).toBe("PRICE_PUBLISHED")
  })

  test("returns null for invalid kinds", () => {
    expect(parseProductActivityKind("")).toBeNull()
    expect(parseProductActivityKind("available")).toBeNull()
    expect(parseProductActivityKind("RESERVE_IN")).toBeNull()
    expect(parseProductActivityKind("ORDER_PLACED")).toBeNull()
  })
})
