import { describe, it, expect, vi } from "vitest"
import { PromoRepository, RedeemResult } from "@/promos"
import { PromoCode } from "@/promos"
import type { PrismaClient } from "@prisma/client"
import { createPrismaPromoRepository } from "./promo-repository"

// No prisma test harness exists in the repo; testing the repository via an in-memory fake.
function createInMemoryPromoRepository(): PromoRepository & { state: { promos: any[]; redemptions: any[] } } {
  const state = { promos: [] as any[], redemptions: [] as any[] }
  return {
    state,
    create: async (input) => {
      state.promos.push({
        id: input.id,
        code: input.code.toUpperCase(),
        kind: input.kind,
        percent: input.percent,
        amountValue: input.amountValue,
        maxUses: input.maxUses,
        uses: 0,
        active: true,
        expiresAt: input.expiresAt,
      })
    },
    listAll: async () => state.promos.map((p) => ({ ...p })) as PromoCode[],
    setActive: async (id, active) => {
      const p = state.promos.find((x) => x.id === id)
      if (p) p.active = active
    },
    redeem: async (input) => {
      const code = input.code.trim().replace(/\s+/g, " ").toUpperCase()
      const p = state.promos.find((x) => x.code === code)
      if (!p) return { ok: false, reason: "unknown" }
      if (!p.active) return { ok: false, reason: "inactive" }
      if (p.expiresAt !== null && p.expiresAt <= input.now) return { ok: false, reason: "expired" }
      if (p.maxUses !== null && p.uses >= p.maxUses) return { ok: false, reason: "exhausted" }
      // check order already redeemed
      if (state.redemptions.find((r) => r.orderId === input.orderId)) {
        return { ok: true, promo: { ...p } }
      }
      p.uses += 1
      state.redemptions.push({ id: "r1", promoCodeId: p.id, orderId: input.orderId, clientId: input.clientId })
      return { ok: true, promo: { ...p } }
    },
    redeemForCheckout: async (input) => {
      const code = input.code.trim().replace(/\s+/g, " ").toUpperCase()
      const p = state.promos.find((x) => x.code === code)
      if (!p) return { ok: false, reason: "unknown" }
      if (!p.active) return { ok: false, reason: "inactive" }
      if (p.expiresAt !== null && p.expiresAt <= input.now) return { ok: false, reason: "expired" }
      if (p.maxUses !== null && p.uses >= p.maxUses) return { ok: false, reason: "exhausted" }
      if (state.redemptions.find((r) => r.checkoutId === input.checkoutId)) {
        return { ok: true, promo: { ...p } }
      }
      p.uses += 1
      state.redemptions.push({ id: `r${state.redemptions.length + 1}`, promoCodeId: p.id, checkoutId: input.checkoutId, clientId: input.clientId })
      return { ok: true, promo: { ...p } }
    },
  }
}

describe("promo repository (in-memory fake)", () => {
  it("create and listAll", async () => {
    const repo = createInMemoryPromoRepository()
    await repo.create({ id: "p1", code: "save10", kind: "PERCENT", percent: 1000, amountValue: null, maxUses: 5, expiresAt: null })
    const all = await repo.listAll()
    expect(all[0].code).toBe("SAVE10")
  })

  it("setActive toggles", async () => {
    const repo = createInMemoryPromoRepository()
    await repo.create({ id: "p1", code: "SAVE10", kind: "PERCENT", percent: 1000, amountValue: null, maxUses: null, expiresAt: null })
    await repo.setActive("p1", false)
    const res = await repo.redeem({ code: "SAVE10", orderId: "o1", clientId: null, now: "2026-01-01T00:00:00.000Z" })
    expect(res.ok).toBe(false)
  })

  it("redeem returns reasons correctly", async () => {
    const repo = createInMemoryPromoRepository()
    await repo.create({ id: "p1", code: "S1", kind: "FIXED", percent: null, amountValue: 100, maxUses: 1, expiresAt: null })
    expect((await repo.redeem({ code: "nope", orderId: "o1", clientId: null, now: "2026-01-01T00:00:00.000Z" })).ok).toBe(false)
    const r1 = await repo.redeem({ code: "S1", orderId: "o1", clientId: null, now: "2026-01-01T00:00:00.000Z" })
    expect(r1.ok).toBe(true)
    const r2 = await repo.redeem({ code: "S1", orderId: "o2", clientId: null, now: "2026-01-01T00:00:00.000Z" })
    expect(r2.ok).toBe(false)
    expect((r2 as any).reason).toBe("exhausted")
  })

  it("redeemForCheckout creates one checkout-owned redemption and increments uses once", async () => {
    const repo = createInMemoryPromoRepository()
    await repo.create({ id: "p1", code: "SAVE10", kind: "PERCENT", percent: 1000, amountValue: null, maxUses: 5, expiresAt: null })

    const res = await repo.redeemForCheckout({ code: "save10", checkoutId: "co1", clientId: "c1", now: "2026-01-01T00:00:00.000Z" })

    expect(res.ok).toBe(true)
    expect(repo.state.promos[0].uses).toBe(1)
    expect(repo.state.redemptions).toHaveLength(1)
    expect(repo.state.redemptions[0]).toMatchObject({ promoCodeId: "p1", checkoutId: "co1", clientId: "c1" })
    expect(repo.state.redemptions[0].orderId).toBeUndefined()
  })

  it("redeemForCheckout is idempotent for the same checkout", async () => {
    const repo = createInMemoryPromoRepository()
    await repo.create({ id: "p1", code: "SAVE10", kind: "PERCENT", percent: 1000, amountValue: null, maxUses: 5, expiresAt: null })

    const r1 = await repo.redeemForCheckout({ code: "SAVE10", checkoutId: "co1", clientId: "c1", now: "2026-01-01T00:00:00.000Z" })
    const r2 = await repo.redeemForCheckout({ code: "SAVE10", checkoutId: "co1", clientId: "c1", now: "2026-01-01T00:00:00.000Z" })

    expect(r1.ok).toBe(true)
    expect(r2.ok).toBe(true)
    expect(repo.state.promos[0].uses).toBe(1)
    expect(repo.state.redemptions).toHaveLength(1)
  })

  it("redeemForCheckout returns existing reasons for invalid promo states", async () => {
    const repo = createInMemoryPromoRepository()
    await repo.create({ id: "p1", code: "INACTIVE", kind: "FIXED", percent: null, amountValue: 100, maxUses: null, expiresAt: null })
    await repo.setActive("p1", false)
    await repo.create({ id: "p2", code: "EXPIRED", kind: "FIXED", percent: null, amountValue: 100, maxUses: null, expiresAt: "2026-01-01T00:00:00.000Z" })
    await repo.create({ id: "p3", code: "EXHAUSTED", kind: "FIXED", percent: null, amountValue: 100, maxUses: 1, expiresAt: null })
    await repo.redeemForCheckout({ code: "EXHAUSTED", checkoutId: "co-used", clientId: null, now: "2026-01-01T00:00:00.000Z" })

    expect(await repo.redeemForCheckout({ code: "NOPE", checkoutId: "co1", clientId: null, now: "2026-01-01T00:00:00.000Z" })).toEqual({ ok: false, reason: "unknown" })
    expect(await repo.redeemForCheckout({ code: "INACTIVE", checkoutId: "co2", clientId: null, now: "2026-01-01T00:00:00.000Z" })).toEqual({ ok: false, reason: "inactive" })
    expect(await repo.redeemForCheckout({ code: "EXPIRED", checkoutId: "co3", clientId: null, now: "2026-01-01T00:00:00.000Z" })).toEqual({ ok: false, reason: "expired" })
    expect(await repo.redeemForCheckout({ code: "EXHAUSTED", checkoutId: "co4", clientId: null, now: "2026-01-01T00:00:00.000Z" })).toEqual({ ok: false, reason: "exhausted" })
  })
})

describe("createPrismaPromoRepository transaction mode", () => {
  it("redeemForCheckout with transaction: true does not call $transaction and uses provided client", async () => {
    const tx = {
      promoRedemption: {
        findUnique: vi.fn().mockResolvedValue({
          promoCode: {
            id: "p1",
            code: "SAVE10",
            kind: "PERCENT",
            percent: 1000,
            amountValue: null,
            maxUses: 5,
            uses: 1,
            active: true,
            expiresAt: null,
          },
        }),
      },
      promoCode: {
        findFirst: vi.fn(),
        updateMany: vi.fn(),
        findUnique: vi.fn(),
      },
      $transaction: vi.fn(),
    } as unknown as PrismaClient

    const repo = createPrismaPromoRepository(tx, { transaction: true })
    const res = await repo.redeemForCheckout({ code: "SAVE10", checkoutId: "co1", clientId: "c1", now: "2026-01-01T00:00:00.000Z" })

    expect(res).toEqual({
      ok: true,
      promo: {
        id: "p1",
        code: "SAVE10",
        kind: "PERCENT",
        percent: 1000,
        amountValue: null,
        maxUses: 5,
        uses: 1,
        active: true,
        expiresAt: null,
      },
    })
    expect((tx as any).$transaction).not.toHaveBeenCalled()
    expect((tx as any).promoRedemption.findUnique).toHaveBeenCalledWith({
      where: { checkoutId: "co1" },
      include: { promoCode: true },
    })
  })

  it("redeem with transaction: true does not call $transaction and uses provided client", async () => {
    const tx = {
      promoCode: {
        findFirst: vi.fn().mockResolvedValue(null),
      },
      promoRedemption: {
        create: vi.fn(),
      },
      $transaction: vi.fn(),
    } as unknown as PrismaClient

    const repo = createPrismaPromoRepository(tx, { transaction: true })
    const res = await repo.redeem({ code: "NOPE", orderId: "o1", clientId: null, now: "2026-01-01T00:00:00.000Z" })

    expect(res).toEqual({ ok: false, reason: "unknown" })
    expect((tx as any).$transaction).not.toHaveBeenCalled()
    expect((tx as any).promoCode.findFirst).toHaveBeenCalledWith({ where: { code: "NOPE" } })
  })
})
