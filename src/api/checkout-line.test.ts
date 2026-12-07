import { describe, expect, it, vi } from "vitest"
import type { Container } from "@/container"
import { client } from "@/accounts"
import { product } from "@/catalogue"
import { money } from "@/shared/money"
import { order, player } from "@/ordering"
import { POLICY_VERSION } from "@/shared/legal"
import { checkoutLineFromInput, priceCheckoutLine, resolveCheckoutContext } from "./checkout-line"
import type { CheckoutInput } from "./checkout"

const item = product({ id: "p1", distributorId: "d1", name: "86", cost: money(10000, "USD"), game: "mlbb" })
const buyer = client("c1")
const created = order({
  id: "o1",
  token: "t1",
  client: buyer,
  product: item,
  player: player("1", "2"),
  price: money(12000, "USD"),
  status: "CREATED",
  coinValue: 100,
  markupPercent: 2000,
  profileId: "prof-created",
})

const input: CheckoutInput = {
  productId: "p1",
  method: "custom",
  profileId: "",
  userId: "1",
  serverId: "2",
  promoCode: "",
  locale: "en",
  termsAccepted: true,
}

const guest = { accountId: null, clientId: null }
const member = { accountId: "a1", clientId: "c1" }
const now = new Date("2026-11-06T00:00:00.000Z")

function fakeContainer(overrides: Partial<Container> = {}): Container {
  const base: any = {
    paymentProviderAvailable: async () => true,
    gatewaySettings: async () => ({ card: true, wallet: true, crypto: true, coins: true, fulfilmentEnabled: true }),
    products: { listActive: async () => [item] },
    gamingProfiles: {
      listByAccount: async () => [],
      add: async (value: any) => ({ id: value.id, clientId: value.clientId, accountId: value.accountId ?? null, userId: value.userId, serverId: value.serverId, game: value.game, playerName: value.playerName ?? null, createdAt: null }),
    },
    distributor: { checkPlayer: async () => ({ valid: true, name: "Player" }) },
    coinSupply: { totalCoins: async () => 0 },
    treasury: { snapshot: async () => ({ usdtValue: 999999990, basisEgpValue: 0, wacEgpValue: 0 }) },
    clients: { findById: async () => buyer, save: async () => {} },
    settings: { get: async () => null },
    productPricing: { get: async () => null },
    p2pRate: { read: async () => null },
    promos: { listAll: async () => [] },
    activity: { sumQualifiedVolumeSince: async () => 0 },
    sellPrices: { listByProduct: async () => [] },
    productReserves: { totalBalance: async () => 0 },
    checkPrice: async () => ({ status: "ok" as const }),
    placeOrder: async (args: any) => ({ order: { ...created, markupPercent: args.markup.percent, coinValue: args.coinValue, profileId: args.profileId }, promoError: null }),
    ...overrides,
  }
  return base as Container
}

describe("checkout-line helpers", () => {
  it("resolveCheckoutContext rejects missing terms", async () => {
    const result = await resolveCheckoutContext(fakeContainer(), guest, { ...input, termsAccepted: false }, { newId: () => "id", now: () => now })
    expect(result).toEqual({ ok: false, error: "terms" })
  })

  it("resolveCheckoutContext returns shared context", async () => {
    const result = await resolveCheckoutContext(fakeContainer(), member, input, { newId: () => "id", now: () => now })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.context.method).toBe("custom")
    expect(result.context.session).toEqual(member)
    expect(result.context.termsVersion).toBe(POLICY_VERSION)
    expect(result.context.termsAcceptedAt).toBe(now.toISOString())
    expect(result.context.provider).toBe("CUSTOM")
  })

  it("priceCheckoutLine returns placeOrder inputs on success", async () => {
    const add = vi.fn(async (value: any) => ({ id: "prof-new", clientId: value.clientId, accountId: value.accountId, userId: value.userId, serverId: value.serverId, game: value.game, playerName: value.playerName ?? null, createdAt: null }))
    const container = fakeContainer({ gamingProfiles: { listByAccount: async () => [], add } as any })
    const ctx = await resolveCheckoutContext(container, member, input, { newId: () => "id", now: () => now })
    expect(ctx.ok).toBe(true)
    if (!ctx.ok) return

    const line = await priceCheckoutLine(container, ctx.context, checkoutLineFromInput(input))
    expect(line.ok).toBe(true)
    if (!line.ok) return
    expect(line.profileId).toBe("prof-new")
    expect(line.resolvedMarkup).toBe(2000)
    expect(line.placeOrderInput).toEqual(expect.objectContaining({
      client: buyer,
      product: item,
      coinValue: 1,
      promoCode: null,
      playerName: "Player",
      profileId: "prof-new",
      termsVersion: POLICY_VERSION,
      termsAcceptedAt: now.toISOString(),
    }))
    expect(add).toHaveBeenCalledTimes(1)
  })

  it("priceCheckoutLine returns discriminated product error", async () => {
    const container = fakeContainer({ products: { listActive: async () => [] } as any })
    const ctx = await resolveCheckoutContext(container, guest, input, { newId: () => "id", now: () => now })
    if (!ctx.ok) throw new Error("ctx")
    expect(await priceCheckoutLine(container, ctx.context, checkoutLineFromInput(input))).toEqual({ ok: false, error: "product" })
  })

  it("priceCheckoutLine returns discriminated player error before distributor on empty id", async () => {
    const checkPlayer = vi.fn(async () => ({ valid: true, name: "Player" }))
    const container = fakeContainer({ distributor: { checkPlayer } as any })
    const ctx = await resolveCheckoutContext(container, guest, input, { newId: () => "id", now: () => now })
    if (!ctx.ok) throw new Error("ctx")
    expect(await priceCheckoutLine(container, ctx.context, { ...checkoutLineFromInput(input), userId: "" })).toEqual({ ok: false, error: "player" })
    expect(checkPlayer).not.toHaveBeenCalled()
  })

  it("priceCheckoutLine returns unavailable for direct-pay sellable shortage", async () => {
    const container = fakeContainer({ treasury: { snapshot: async () => ({ usdtValue: 1000, basisEgpValue: 0, wacEgpValue: 0 }) } as any })
    const ctx = await resolveCheckoutContext(container, guest, input, { newId: () => "id", now: () => now })
    if (!ctx.ok) throw new Error("ctx")
    expect(await priceCheckoutLine(container, ctx.context, checkoutLineFromInput(input))).toEqual({ ok: false, error: "unavailable" })
  })

  it("priceCheckoutLine returns price error when guard check fails", async () => {
    const container = fakeContainer({ checkPrice: async () => ({ status: "held" as const, driftPercent: 300 }) as any })
    const ctx = await resolveCheckoutContext(container, guest, input, { newId: () => "id", now: () => now })
    if (!ctx.ok) throw new Error("ctx")
    expect(await priceCheckoutLine(container, ctx.context, checkoutLineFromInput(input))).toEqual({ ok: false, error: "price" })
  })
})
