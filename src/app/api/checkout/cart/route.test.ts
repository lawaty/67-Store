import { beforeEach, describe, expect, it, vi } from "vitest"
import type { Container } from "@/container"
import { client } from "@/accounts"
import { product } from "@/catalogue"
import { order, player } from "@/ordering"
import { money } from "@/shared/money"
import { payment } from "@/payments"
import { percentFromAmount, sellPriceAmounts } from "@/shared/sell-price"
import type { Checkout } from "@/checkout/domain/checkout"

const getContainerMock = vi.fn()
const sessionFromRequestMock = vi.fn()

vi.mock("@/api/container", () => ({
  getContainer: () => getContainerMock(),
}))
vi.mock("@/api/auth", () => ({
  sessionFromRequest: (request: Request) => sessionFromRequestMock(request),
}))

const { POST } = await import("./route")

const item = product({ id: "p1", distributorId: "d1", name: "86", cost: money(10000, "EGP"), game: "mlbb" })
const buyer = client("c1")

const confirmedRow = (productId: string, levelKey: string, priceValue: number, costValue = 10000) => {
  const reservePercent = 1000
  const reserveValue = sellPriceAmounts({ costValue, currency: "EGP", reservePercent, profitPercent: 0 }).reserveValue
  const profitValue = priceValue - costValue - reserveValue
  const profitPercent = percentFromAmount(profitValue, costValue)
  return {
    productId,
    levelKey,
    reservePercent,
    profitPercent,
    currency: "EGP",
    confirmedAt: "2026-01-01T00:00:00.000Z",
  }
}

const defaultConfirmedPrices = (productId: string, priceValue = 12000, costValue = 10000) =>
  ["epic", "mythic", "immortal", "level_0", "level_1"].map((key) => confirmedRow(productId, key, priceValue, costValue))

function fakeContainer(options: { products?: unknown[]; buyer?: ReturnType<typeof client> | null } = {}) {
  const findById = vi.fn(async () => options.buyer ?? null)
  const saveClient = vi.fn(async () => {})
  const startCalls: { checkout: Checkout; provider: string; returnUrl: string }[] = []
  const checkouts: Checkout[] = []
  let orderSeq = 0

  const base: any = {
    checkouts: {
      findById: async (id: string) => checkouts.find((checkout) => checkout.id === id) ?? null,
      findByToken: async (token: string) => checkouts.find((checkout) => checkout.token === token) ?? null,
      save: async (checkout: Checkout) => {
        checkouts.push(checkout)
      },
    },
    startCheckoutPayment: async (input: any) => {
      startCalls.push(input)
      return {
        ok: true as const,
        payment: payment({
          id: "pay_1",
          checkoutId: input.checkout.id,
          provider: input.provider,
          providerReference: "fake_paymob",
          amount: money(input.checkout.totalValue, input.checkout.currency),
          status: "PENDING",
        }),
        redirectUrl: "/checkout/fake/ref",
      }
    },
    paymentProviderAvailable: async () => true,
    gatewaySettings: async () => ({ card: true, wallet: true, crypto: true, coins: true, fulfilmentEnabled: true }),
    products: { listActive: async () => options.products ?? [item] },
    gamingProfiles: {
      listByAccount: async () => [],
      add: async (value: any) => ({ ...value, playerName: value.playerName ?? null, createdAt: null }),
    },
    distributor: { checkPlayer: async () => ({ valid: true, name: "Player" }) },
    coinSupply: { totalCoins: async () => 0 },
    treasury: { snapshot: async () => ({ usdtValue: 999999990, basisEgpValue: 0, wacEgpValue: 0 }) },
    clients: { findById, save: saveClient },
    settings: { get: async () => null },
    productPricing: { get: async () => null },
    p2pRate: { read: async () => null },
    promos: { listAll: async () => [] },
    activity: { sumQualifiedVolumeSince: async () => 0 },
    sellPrices: {
      listByProduct: async (productId: string) =>
        productId === "p1" ? defaultConfirmedPrices("p1") : [],
    },
    productReserves: { totalBalance: async () => 0 },
    checkPrice: async () => ({ status: "ok" as const }),
    placeOrder: async () => {
      throw new Error("root placeOrder should not be used in cart confirm")
    },
    withCheckoutTransaction: async (fn: any) => {
      const stagedCheckouts: Checkout[] = []
      const tx = {
        checkouts: {
          save: async (checkout: Checkout) => {
            stagedCheckouts.push(checkout)
          },
        },
        orders: {},
        promos: {
          redeemForCheckout: async () => ({
            ok: true as const,
            promo: {
              id: "promo-fix",
              code: "SAVE",
              kind: "FIXED" as const,
              percent: null,
              amountValue: 1000,
              maxUses: null,
              uses: 0,
              active: true,
              expiresAt: null,
            },
          }),
        },
        placeOrder: async (input: any) => {
          orderSeq += 1
          const placed = order({
            id: `ord-${orderSeq}`,
            token: `tok-${orderSeq}`,
            client: input.client,
            product: input.product,
            player: input.player,
            price: money(input.confirmedSellPrice.priceValue, input.product.cost.currency),
            status: "CREATED",
            coinValue: input.coinValue,
            markupPercent: input.markup.percent,
            profileId: input.profileId,
            checkoutId: input.checkoutId,
          })
          return { order: placed, promoError: null }
        },
      }
      const result = await fn(tx)
      for (const checkout of stagedCheckouts) checkouts.push(checkout)
      return result
    },
  }

  return { container: base as Container, findById, saveClient, startCalls, checkouts }
}

function post(body: unknown): Promise<Response> {
  return POST(
    new Request("http://localhost/api/checkout/cart", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
      headers: { "content-type": "application/json" },
    }),
  )
}

const body = (overrides: Record<string, unknown> = {}) => ({
  items: [{ productId: "p1", quantity: 1 }],
  method: "custom",
  profileId: "",
  userId: "1",
  serverId: "2",
  promoCode: "",
  locale: "en",
  termsAccepted: true,
  ...overrides,
})

beforeEach(() => {
  vi.clearAllMocks()
  sessionFromRequestMock.mockReturnValue(null)
})

describe("POST /api/checkout/cart", () => {
  it("quotes the cart when no expected total is supplied", async () => {
    const { container, findById, saveClient } = fakeContainer()
    getContainerMock.mockReturnValue(container)

    const response = await post(body())

    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toEqual({
      ok: true,
      quote: {
        currency: "EGP",
        subtotalValue: 12000,
        discountValue: 0,
        totalValue: 12000,
        orderCount: 1,
        items: [
          {
            productId: "p1",
            quantity: 1,
            unitPriceValue: 12000,
            discountValue: 0,
            lineTotalValue: 12000,
            orderCount: 1,
          },
        ],
      },
    })
    expect(findById).not.toHaveBeenCalled()
    expect(saveClient).toHaveBeenCalledTimes(1)
  })

  it("resolves a signed-in viewer through the session account", async () => {
    const { container, findById } = fakeContainer({ buyer })
    getContainerMock.mockReturnValue(container)
    sessionFromRequestMock.mockReturnValue({ accountId: "a1", clientId: "c1" })

    const response = await post(body())

    expect(response.status).toBe(200)
    expect(findById).toHaveBeenCalledWith("c1")
  })

  it("creates the checkout and returns its payment result on confirm", async () => {
    const { container, startCalls } = fakeContainer({ buyer })
    getContainerMock.mockReturnValue(container)
    sessionFromRequestMock.mockReturnValue({ accountId: "a1", clientId: "c1" })

    const response = await post(body({ expectedTotalValue: 12000 }))

    expect(response.status).toBe(200)
    const result = await response.json()
    expect(result).toMatchObject({
      ok: true,
      status: "created",
      checkoutId: expect.any(String),
      receiptToken: expect.any(String),
      orders: [{ id: expect.any(String), number: expect.any(String) }],
      payment: { ok: true, redirectUrl: "/checkout/fake/ref" },
    })
    expect(startCalls).toHaveLength(1)
    expect(startCalls[0].checkout.clientId).toBe("c1")
    expect(startCalls[0].provider).toBe("CUSTOM")
    expect(startCalls[0].returnUrl).toBe(`/receipt/${result.receiptToken}`)
  })

  it("returns price_changed with the new quote at 409 and starts no payment", async () => {
    const { container, startCalls } = fakeContainer()
    getContainerMock.mockReturnValue(container)

    const response = await post(body({ expectedTotalValue: 9999 }))

    expect(response.status).toBe(409)
    await expect(response.json()).resolves.toEqual({
      ok: true,
      status: "price_changed",
      quote: expect.objectContaining({ currency: "EGP", totalValue: 12000 }),
    })
    expect(startCalls).toHaveLength(0)
  })

  it("returns 400 for a body without an items array", async () => {
    const { container } = fakeContainer()
    getContainerMock.mockReturnValue(container)

    const response = await post({ method: "egp", termsAccepted: true })

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "bad_request" })
    expect(getContainerMock).not.toHaveBeenCalled()
  })

  it("returns 400 for malformed JSON", async () => {
    const response = await post("{not-json")

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "bad_request" })
    expect(getContainerMock).not.toHaveBeenCalled()
  })

  it("returns 400 for an unknown product", async () => {
    const { container } = fakeContainer({ products: [] })
    getContainerMock.mockReturnValue(container)

    const response = await post(body({ items: [{ productId: "missing", quantity: 1 }] }))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "product" })
  })

  it("returns 400 when the terms are not accepted", async () => {
    const { container } = fakeContainer()
    getContainerMock.mockReturnValue(container)

    const response = await post(body({ termsAccepted: false }))

    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toEqual({ error: "terms" })
  })

  it("exposes only POST, leaving other HTTP methods to Next's 405 handling", async () => {
    const route = (await import("./route")) as Record<string, unknown>
    expect(Object.keys(route)).toEqual(["POST"])
    expect(route.GET).toBeUndefined()
  })
})
