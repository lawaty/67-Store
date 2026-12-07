import { describe, expect, it } from "vitest"
import type { CartDto, StorefrontProductDto } from "@/api/contracts"
import { cartLineViews, cartTotal } from "./lines"

function product(overrides: Partial<StorefrontProductDto> & Pick<StorefrontProductDto, "id" | "name">): StorefrontProductDto {
  const buyable = overrides.buyable ?? true
  return {
    id: overrides.id,
    name: overrides.name,
    price: overrides.price ?? { value: 12000, currency: "USD" },
    egp: overrides.egp ?? { value: 582000, currency: "EGP" },
    coins: overrides.coins ?? 120,
    isDiamond: overrides.isDiamond ?? true,
    directPayAvailable: overrides.directPayAvailable ?? buyable,
    buyable,
    coinsBuyable: overrides.coinsBuyable ?? buyable,
    coinsGap: overrides.coinsGap ?? 0,
    fundingGapValue: overrides.fundingGapValue ?? 0,
    unavailableReason: overrides.unavailableReason ?? null,
  }
}

function cart(items: CartDto["items"]): CartDto {
  return { game: "mlbb", items, totalQuantity: items.reduce((sum, item) => sum + item.quantity, 0) }
}

describe("cartLineViews", () => {
  it("joins cart items to storefront products and computes line totals", () => {
    const lines = cartLineViews(
      cart([{ productId: "p1", quantity: 3 }]),
      [product({ id: "p1", name: "86 Diamonds", price: { value: 12000, currency: "USD" } })],
      "custom",
    )

    expect(lines).toEqual([
      {
        productId: "p1",
        name: "86 Diamonds",
        quantity: 3,
        unitPrice: { value: 12000, currency: "USD" },
        lineTotal: { value: 36000, currency: "USD" },
        buyable: true,
        unavailableReason: null,
        href: "/mlbb/86-diamonds/custom",
      },
    ])
  })

  it("marks missing products inactive with null pricing and no href", () => {
    const lines = cartLineViews(cart([{ productId: "missing", quantity: 1 }]), [], "custom")

    expect(lines[0]).toEqual({
      productId: "missing",
      name: "missing",
      quantity: 1,
      unitPrice: null,
      lineTotal: null,
      buyable: false,
      unavailableReason: "inactive",
      href: null,
    })
  })

  it("keeps href for present but unbuyable products and carries unavailable reason", () => {
    const lines = cartLineViews(
      cart([{ productId: "p1", quantity: 2 }]),
      [
        product({
          id: "p1",
          name: "86 Diamonds",
          buyable: false,
          directPayAvailable: false,
          unavailableReason: "insufficient_funds",
          fundingGapValue: 500,
        }),
      ],
      "coins",
    )

    expect(lines[0]).toMatchObject({
      href: "/mlbb/86-diamonds/coins",
      buyable: false,
      unavailableReason: "insufficient_funds",
      lineTotal: { value: 24000, currency: "USD" },
    })
  })
})

describe("cartTotal", () => {
  it("sums priced line totals in the same currency", () => {
    expect(
      cartTotal([
        { productId: "a", name: "A", quantity: 2, unitPrice: { value: 1000, currency: "USD" }, lineTotal: { value: 2000, currency: "USD" }, buyable: true, unavailableReason: null, href: "/a" },
        { productId: "b", name: "B", quantity: 1, unitPrice: { value: 500, currency: "USD" }, lineTotal: { value: 500, currency: "USD" }, buyable: true, unavailableReason: null, href: "/b" },
      ]),
    ).toEqual({ value: 2500, currency: "USD" })
  })

  it("returns null when there are no priced lines", () => {
    expect(
      cartTotal([
        { productId: "a", name: "a", quantity: 1, unitPrice: null, lineTotal: null, buyable: false, unavailableReason: "inactive", href: null },
      ]),
    ).toBeNull()
    expect(cartTotal([])).toBeNull()
  })

  it("returns null when currencies differ", () => {
    expect(
      cartTotal([
        { productId: "a", name: "A", quantity: 1, unitPrice: { value: 1000, currency: "USD" }, lineTotal: { value: 1000, currency: "USD" }, buyable: true, unavailableReason: null, href: "/a" },
        { productId: "b", name: "B", quantity: 1, unitPrice: { value: 1000, currency: "EGP" }, lineTotal: { value: 1000, currency: "EGP" }, buyable: true, unavailableReason: null, href: "/b" },
      ]),
    ).toBeNull()
  })
})
