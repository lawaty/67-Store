import { describe, expect, test } from "vitest"
import fc from "fast-check"
import { money } from "../../shared/money"
import { product } from "@/catalogue"
import { player } from "./player"
import { client } from "@/accounts"
import { order, apply, attachPayment, attachDistributorOrder, restateCost, withReserveOverflow } from "./order"
import { InvalidTransition } from "./order-status"

function makeFixture() {
  const c = client("c1")
  const p = product({ id: "p1", distributorId: "d1", name: "Topup", cost: money(10000, "USD"), game: "mlbb" })
  const pl = player("u1", "s1")
  const price = money(10000, "USD")
  return { c, p, pl, price }
}

describe("order", () => {
  test("order(...) starts at CREATED with both references null.", () => {
    const { c, p, pl, price } = makeFixture()
    const o = order({ id: "o1", token: "tok_1", profileId: "prof1", client: c, product: p, player: pl, price ,
    markupPercent: 0,
  })
    expect(o.status).toBe("CREATED")
    expect(o.paymentReference).toBe(null)
    expect(o.distributorOrderId).toBe(null)
    expect(o.coinValue).toBe(null)
    expect(o.costUsdtValue).toBe(null)
  })

  test("order(...) throws RangeError for a blank id.", () => {
    const { c, p, pl, price } = makeFixture()
    expect(() => order({ id: "", token: "tok_1", profileId: "prof1", client: c, product: p, player: pl, price ,
    markupPercent: 0,
  })).toThrow(RangeError)
    expect(() => order({ id: "   ", token: "tok_1", profileId: "prof1", client: c, product: p, player: pl, price ,
    markupPercent: 0,
  })).toThrow(RangeError)
  })

  test("order(...) throws RangeError for a blank token.", () => {
    const { c, p, pl, price } = makeFixture()
    expect(() => order({ id: "o1", token: "", profileId: "prof1", client: c, product: p, player: pl, price ,
    markupPercent: 0,
  })).toThrow(RangeError)
    expect(() => order({ id: "o1", token: "   ", profileId: "prof1", client: c, product: p, player: pl, price ,
    markupPercent: 0,
  })).toThrow(RangeError)
  })

  test("order(...) throws RangeError for a blank profileId.", () => {
    const { c, p, pl, price } = makeFixture()
    expect(() => order({ id: "o1", token: "tok_1", profileId: "", client: c, product: p, player: pl, price ,
    markupPercent: 0,
  })).toThrow(RangeError)
    expect(() => order({ id: "o1", token: "tok_1", profileId: "   ", client: c, product: p, player: pl, price ,
    markupPercent: 0,
  })).toThrow(RangeError)
  })

  test("The happy path: request payment, confirm payment, attach the payment reference, start fulfilment, attach the distributor order id, then delivery succeeded — each step returns the expected status and keeps the earlier fields.", () => {
    const { c, p, pl, price } = makeFixture()
    const o0 = order({ id: "o2", token: "tok_1", profileId: "prof1", client: c, product: p, player: pl, price ,
    markupPercent: 0,
  })
    expect(o0.id).toBe("o2")
    expect(o0.client).toBe(c)
    expect(o0.product).toBe(p)
    expect(o0.player).toBe(pl)
    expect(o0.price).toBe(price)

    const o1 = apply(o0, "REQUEST_PAYMENT")
    expect(o1.status).toBe("AWAITING_PAYMENT")
    expect(o1.paymentReference).toBe(null)
    expect(o1.distributorOrderId).toBe(null)
    expect(o1.id).toBe("o2")
    expect(o1.client).toBe(c)
    expect(o1.product).toBe(p)
    expect(o1.player).toBe(pl)
    expect(o1.price).toBe(price)

    const o2 = attachPayment(o1, "pay_123")
    expect(o2.status).toBe("AWAITING_PAYMENT")
    expect(o2.paymentReference).toBe("pay_123")
    expect(o2.distributorOrderId).toBe(null)

    const o3 = apply(o2, "PAYMENT_CONFIRMED")
    expect(o3.status).toBe("PAID")
    expect(o3.paymentReference).toBe("pay_123")
    expect(o3.distributorOrderId).toBe(null)

    const o4 = apply(o3, "FULFILMENT_STARTED")
    expect(o4.status).toBe("FULFILLING")
    expect(o4.paymentReference).toBe("pay_123")

    const o5 = attachDistributorOrder(o4, "dist_456")
    expect(o5.status).toBe("FULFILLING")
    expect(o5.paymentReference).toBe("pay_123")
    expect(o5.distributorOrderId).toBe("dist_456")

    const o6 = apply(o5, "DELIVERY_SUCCEEDED")
    expect(o6.status).toBe("DELIVERED")
    expect(o6.paymentReference).toBe("pay_123")
    expect(o6.distributorOrderId).toBe("dist_456")
    expect(o6.id).toBe("o2")
    expect(o6.client).toBe(c)
    expect(o6.product).toBe(p)
    expect(o6.player).toBe(pl)
    expect(o6.price).toBe(price)
  })

  test("apply never mutates its input: the original still has its old status after the call.", () => {
    const { c, p, pl, price } = makeFixture()
    const o0 = order({ id: "o3", token: "tok_1", profileId: "prof1", client: c, product: p, player: pl, price ,
    markupPercent: 0,
  })
    expect(o0.status).toBe("CREATED")
    const o1 = apply(o0, "REQUEST_PAYMENT")
    expect(o0.status).toBe("CREATED")
    expect(o1.status).toBe("AWAITING_PAYMENT")
  })

  test("attachPayment throws InvalidTransition when the order is CREATED or PAID.", () => {
    const { c, p, pl, price } = makeFixture()
    const oCreated = order({ id: "o4", token: "tok_1", profileId: "prof1", client: c, product: p, player: pl, price ,
    markupPercent: 0,
  })
    expect(() => attachPayment(oCreated, "ref")).toThrow(InvalidTransition)
    expect(() => attachPayment(oCreated, "ref")).toThrow("Cannot attach a payment to CREATED")

    const oPaid = apply(apply(oCreated, "REQUEST_PAYMENT"), "PAYMENT_CONFIRMED")
    expect(() => attachPayment(oPaid, "ref")).toThrow(InvalidTransition)
    expect(() => attachPayment(oPaid, "ref")).toThrow("Cannot attach a payment to PAID")
  })

  test("attachDistributorOrder throws InvalidTransition when the order is PAID or DELIVERED.", () => {
    const { c, p, pl, price } = makeFixture()
    const oCreated = order({ id: "o5", token: "tok_1", profileId: "prof1", client: c, product: p, player: pl, price ,
    markupPercent: 0,
  })
    const oPaid = apply(apply(oCreated, "REQUEST_PAYMENT"), "PAYMENT_CONFIRMED")
    expect(() => attachDistributorOrder(oPaid, "ref")).toThrow(InvalidTransition)
    expect(() => attachDistributorOrder(oPaid, "ref")).toThrow("Cannot attach a distributor order to PAID")

    const oFulfilled = apply(oPaid, "FULFILMENT_STARTED")
    const oDelivered = apply(attachDistributorOrder(oFulfilled, "d"), "DELIVERY_SUCCEEDED")
    expect(() => attachDistributorOrder(oDelivered, "ref")).toThrow(InvalidTransition)
    expect(() => attachDistributorOrder(oDelivered, "ref")).toThrow("Cannot attach a distributor order to DELIVERED")
  })

  test("attachPayment and attachDistributorOrder throw RangeError for a blank reference.", () => {
    const { c, p, pl, price } = makeFixture()
    const oAwaiting = apply(order({ id: "o6", token: "tok_1", profileId: "prof1", client: c, product: p, player: pl, price ,
    markupPercent: 0,
  }), "REQUEST_PAYMENT")
    expect(() => attachPayment(oAwaiting, "")).toThrow(RangeError)
    expect(() => attachPayment(oAwaiting, "   ")).toThrow(RangeError)

    const oPaid = apply(oAwaiting, "PAYMENT_CONFIRMED")
    const oFulfilling = apply(oPaid, "FULFILMENT_STARTED")
    expect(() => attachDistributorOrder(oFulfilling, "")).toThrow(RangeError)
    expect(() => attachDistributorOrder(oFulfilling, "   ")).toThrow(RangeError)
  })

  test("Every returned order is frozen.", () => {
    const { c, p, pl, price } = makeFixture()
    const o0 = order({ id: "o7", token: "tok_1", profileId: "prof1", client: c, product: p, player: pl, price ,
    markupPercent: 0,
  })
    expect(Object.isFrozen(o0)).toBe(true)
    const o1 = apply(o0, "REQUEST_PAYMENT")
    expect(Object.isFrozen(o1)).toBe(true)
    const o2 = attachPayment(o1, "ref")
    expect(Object.isFrozen(o2)).toBe(true)
    const o3 = apply(o2, "PAYMENT_CONFIRMED")
    expect(Object.isFrozen(o3)).toBe(true)
    const o4 = apply(o3, "FULFILMENT_STARTED")
    const o5 = attachDistributorOrder(o4, "dref")
    expect(Object.isFrozen(o5)).toBe(true)
  })

  test("order() defaults wacEgpValue, cogsEgpValue, tradingMarginValue and coinValue to null.", () => {
    const { c, p, pl, price } = makeFixture()
    const o = order({ id: "oX", token: "tok_1", profileId: "prof1", client: c, product: p, player: pl, price ,
    markupPercent: 0,
  })
    expect(o.wacEgpValue).toBeNull()
    expect(o.cogsEgpValue).toBeNull()
    expect(o.tradingMarginValue).toBeNull()
    expect(o.coinValue).toBeNull()
    expect(o.costUsdtValue).toBeNull()
  })

  test("restateCost stores costUsdtValue and rejects a negative value.", () => {
    const { c, p, pl, price } = makeFixture()
    const o = order({ id: "oR", token: "tok_r", profileId: "prof1", client: c, product: p, player: pl, price, costValue: 100, costUsdtValue: null, markupPercent: 0 })
    const next = restateCost(o, { costValue: 17, costUsdtValue: 165, cogsEgpValue: 8, tradingMarginValue: 9983 })
    expect(next.costValue).toBe(17)
    expect(next.costUsdtValue).toBe(165)
    expect(next.cogsEgpValue).toBe(8)
    expect(next.tradingMarginValue).toBe(9983)
    expect(() => restateCost(o, { costValue: 17, costUsdtValue: -1, cogsEgpValue: 8, tradingMarginValue: 9983 })).toThrow(RangeError)
  })

  test("order() accepts a positive safe coinValue and rejects null, zero, negative, non-integer and non-safe values.", () => {
    const { c, p, pl, price } = makeFixture()
    expect(order({ id: "oX", token: "tok_1", profileId: "prof1", client: c, product: p, player: pl, price, coinValue: 100, markupPercent: 0 }).coinValue).toBe(100)
    expect(order({ id: "oX", token: "tok_1", profileId: "prof1", client: c, product: p, player: pl, price, coinValue: null, markupPercent: 0 }).coinValue).toBeNull()
    expect(() => order({ id: "oX", token: "tok_1", profileId: "prof1", client: c, product: p, player: pl, price, coinValue: 0, markupPercent: 0 })).toThrow(RangeError)
    expect(() => order({ id: "oX", token: "tok_1", profileId: "prof1", client: c, product: p, player: pl, price, coinValue: -1, markupPercent: 0 })).toThrow(RangeError)
    expect(() => order({ id: "oX", token: "tok_1", profileId: "prof1", client: c, product: p, player: pl, price, coinValue: 1.5, markupPercent: 0 })).toThrow(RangeError)
    expect(() => order({ id: "oX", token: "tok_1", profileId: "prof1", client: c, product: p, player: pl, price, coinValue: Number.NaN, markupPercent: 0 })).toThrow(RangeError)
  })

  test("order() rejects a negative value for the snapshot fields.", () => {
    const { c, p, pl, price } = makeFixture()
    expect(() => order({ id: "oX", token: "tok_1", profileId: "prof1", client: c, product: p, player: pl, price, wacEgpValue: -1 ,
    markupPercent: 0,
  })).toThrow(RangeError)
    expect(() => order({ id: "oX", token: "tok_1", profileId: "prof1", client: c, product: p, player: pl, price, cogsEgpValue: -1 ,
    markupPercent: 0,
  })).toThrow(RangeError)
    expect(() => order({ id: "oX", token: "tok_1", profileId: "prof1", client: c, product: p, player: pl, price, tradingMarginValue: -1 ,
    markupPercent: 0,
  })).toThrow(RangeError)
  })

  test("order() rejects a negative or non-integer markupPercent.", () => {
    const { c, p, pl, price } = makeFixture()
    expect(() => order({ id: "oX", token: "tok_1", profileId: "prof1", client: c, product: p, player: pl, price, markupPercent: -1 })).toThrow(RangeError)
    expect(() => order({ id: "oX", token: "tok_1", profileId: "prof1", client: c, product: p, player: pl, price, markupPercent: 1.5 })).toThrow(RangeError)
    expect(() => order({ id: "oX", token: "tok_1", profileId: "prof1", client: c, product: p, player: pl, price, markupPercent: NaN as unknown as number })).toThrow(RangeError)
  })

  test("markupPercent is preserved through transitions and attachments; historical reads may be null.", () => {
    const { c, p, pl, price } = makeFixture()
    const o0 = order({ id: "oM", token: "tok_m", profileId: "prof1", client: c, product: p, player: pl, price, markupPercent: 1500 })
    expect(o0.markupPercent).toBe(1500)
    const o1 = attachPayment(apply(o0, "REQUEST_PAYMENT"), "pay_m")
    expect(o1.markupPercent).toBe(1500)
    const o2 = apply(o1, "PAYMENT_CONFIRMED")
    const o3 = attachDistributorOrder(apply(o2, "FULFILMENT_STARTED"), "dist_m")
    expect(o3.markupPercent).toBe(1500)
    const o4 = apply(o3, "DELIVERY_SUCCEEDED")
    expect(o4.markupPercent).toBe(1500)
    const legacy = order({ id: "oL", token: "tok_l", profileId: "prof1", client: c, product: p, player: pl, price, markupPercent: null })
    expect(legacy.markupPercent).toBeNull()
  })

  test("coinValue is preserved through transitions and attachments; legacy orders remain null.", () => {
    const { c, p, pl, price } = makeFixture()
    const o0 = order({ id: "oC", token: "tok_c", profileId: "prof1", client: c, product: p, player: pl, price, coinValue: 100, markupPercent: 1500 })
    expect(o0.coinValue).toBe(100)
    const o1 = attachPayment(apply(o0, "REQUEST_PAYMENT"), "pay_c")
    expect(o1.coinValue).toBe(100)
    const o2 = apply(o1, "PAYMENT_CONFIRMED")
    const o3 = attachDistributorOrder(apply(o2, "FULFILMENT_STARTED"), "dist_c")
    expect(o3.coinValue).toBe(100)
    const o4 = apply(o3, "DELIVERY_SUCCEEDED")
    expect(o4.coinValue).toBe(100)
    const legacy = order({ id: "oCL", token: "tok_cl", profileId: "prof1", client: c, product: p, player: pl, price, markupPercent: 0 })
    expect(legacy.coinValue).toBeNull()
  })

  test("factory stores termsVersion and termsAcceptedAt when provided.", () => {
    const { c, p, pl, price } = makeFixture()
    const o = order({
      id: "oT",
      token: "tok_t",
      profileId: "prof1",
      client: c,
      product: p,
      player: pl,
      price,
      markupPercent: 0,
      termsVersion: "  v1  ",
      termsAcceptedAt: "2026-01-02T03:04:05.000Z",
    })
    expect(o.termsVersion).toBe("v1")
    expect(o.termsAcceptedAt).toBe("2026-01-02T03:04:05.000Z")
  })

  test("missing or empty consent values become null.", () => {
    const { c, p, pl, price } = makeFixture()
    const o = order({
      id: "oT2",
      token: "tok_t2",
      profileId: "prof1",
      client: c,
      product: p,
      player: pl,
      price,
      markupPercent: 0,
      termsVersion: "   ",
      termsAcceptedAt: "",
    })
    expect(o.termsVersion).toBeNull()
    expect(o.termsAcceptedAt).toBeNull()
    const o2 = order({ id: "oT3", token: "tok_t3", profileId: "prof1", client: c, product: p, player: pl, price, markupPercent: 0 })
    expect(o2.termsVersion).toBeNull()
    expect(o2.termsAcceptedAt).toBeNull()
  })

  test("factory throws RangeError for an invalid termsAcceptedAt timestamp.", () => {
    const { c, p, pl, price } = makeFixture()
    expect(() =>
      order({
        id: "oT4",
        token: "tok_t4",
        profileId: "prof1",
        client: c,
        product: p,
        player: pl,
        price,
        markupPercent: 0,
        termsAcceptedAt: "not-a-date",
      })
    ).toThrow(RangeError)
  })

  test("an order created without consent still has null after attachPayment/apply.", () => {
    const { c, p, pl, price } = makeFixture()
    const o0 = order({ id: "oT5", token: "tok_t5", profileId: "prof1", client: c, product: p, player: pl, price, markupPercent: 0 })
    const o1 = attachPayment(apply(o0, "REQUEST_PAYMENT"), "pay_t")
    expect(o1.termsVersion).toBeNull()
    expect(o1.termsAcceptedAt).toBeNull()
    const o2 = apply(o1, "PAYMENT_CONFIRMED")
    expect(o2.termsVersion).toBeNull()
    expect(o2.termsAcceptedAt).toBeNull()
  })

  test("default is \"STOREFRONT\" when omitted", () => {
    const { c, p, pl, price } = makeFixture()
    const o = order({ id: "oS1", token: "tok_1", profileId: "prof1", client: c, product: p, player: pl, price, markupPercent: 0 })
    expect(o.source).toBe("STOREFRONT")
  })

  test("accepts \"MANUAL\" and returns it", () => {
    const { c, p, pl, price } = makeFixture()
    const o = order({ id: "oS2", token: "tok_1", profileId: "prof1", client: c, product: p, player: pl, price, markupPercent: 0, source: "MANUAL" })
    expect(o.source).toBe("MANUAL")
  })

  test("apply(order, event) preserves source: \"MANUAL\" (use a legal transition)", () => {
    const { c, p, pl, price } = makeFixture()
    const o0 = order({ id: "oS3", token: "tok_1", profileId: "prof1", client: c, product: p, player: pl, price, markupPercent: 0, source: "MANUAL" })
    const o1 = apply(o0, "REQUEST_PAYMENT")
    expect(o1.source).toBe("MANUAL")
  })

  test("attachPayment and attachDistributorOrder preserve source: \"MANUAL\" (use their required pre-states)", () => {
    const { c, p, pl, price } = makeFixture()
    const o0 = order({ id: "oS4", token: "tok_1", profileId: "prof1", client: c, product: p, player: pl, price, markupPercent: 0, source: "MANUAL" })
    const o1 = attachPayment(apply(o0, "REQUEST_PAYMENT"), "pay_123")
    expect(o1.source).toBe("MANUAL")
    const o2 = apply(o1, "PAYMENT_CONFIRMED")
    const o3 = attachDistributorOrder(apply(o2, "FULFILMENT_STARTED"), "dist_456")
    expect(o3.source).toBe("MANUAL")
  })

  test("an invalid source (cast through unknown) throws", () => {
    const { c, p, pl, price } = makeFixture()
    expect(() => order({ id: "oS5", token: "tok_1", profileId: "prof1", client: c, product: p, player: pl, price, markupPercent: 0, source: "BAD" as unknown as any })).toThrow()
  })

  test("factory defaults pricingTrace and guardSurchargeValue to null when omitted", () => {
    const { c, p, pl, price } = makeFixture()
    const o = order({ id: "oPT", token: "tok_pt", profileId: "prof1", client: c, product: p, player: pl, price, markupPercent: 0 })
    expect(o.pricingTrace).toBeNull()
    expect(o.guardSurchargeValue).toBeNull()
  })

  test("accepts guardSurchargeValue of 0, positive and negative integers", () => {
    const { c, p, pl, price } = makeFixture()
    expect(order({ id: "oG0", token: "tok_g", profileId: "prof1", client: c, product: p, player: pl, price, markupPercent: 0, guardSurchargeValue: 0 }).guardSurchargeValue).toBe(0)
    expect(order({ id: "oGP", token: "tok_g", profileId: "prof1", client: c, product: p, player: pl, price, markupPercent: 0, guardSurchargeValue: 500 }).guardSurchargeValue).toBe(500)
    expect(order({ id: "oGN", token: "tok_g", profileId: "prof1", client: c, product: p, player: pl, price, markupPercent: 0, guardSurchargeValue: -250 }).guardSurchargeValue).toBe(-250)
  })

  test("rejects non-integer guardSurchargeValue with RangeError", () => {
    const { c, p, pl, price } = makeFixture()
    expect(() => order({ id: "oGB", token: "tok_g", profileId: "prof1", client: c, product: p, player: pl, price, markupPercent: 0, guardSurchargeValue: 1.5 })).toThrow(RangeError)
    expect(() => order({ id: "oGB", token: "tok_g", profileId: "prof1", client: c, product: p, player: pl, price, markupPercent: 0, guardSurchargeValue: Number.NaN })).toThrow(RangeError)
  })

  test("factory defaults the sell price snapshot fields to null when omitted", () => {
    const { c, p, pl, price } = makeFixture()
    const o = order({ id: "oSP", token: "tok_sp", profileId: "prof1", client: c, product: p, player: pl, price, markupPercent: 0 })
    expect(o.sellPriceLevelKey).toBeNull()
    expect(o.reserveShareValue).toBeNull()
    expect(o.profitShareValue).toBeNull()
    expect(o.otherValue).toBeNull()
  })

  test("accepts the sell price snapshot fields and trims the level key", () => {
    const { c, p, pl, price } = makeFixture()
    const o = order({ id: "oSP2", token: "tok_sp2", profileId: "prof1", client: c, product: p, player: pl, price, markupPercent: 0, sellPriceLevelKey: " epic ", reserveShareValue: 1000, profitShareValue: 2000, otherValue: -50 })
    expect(o.sellPriceLevelKey).toBe("epic")
    expect(o.reserveShareValue).toBe(1000)
    expect(o.profitShareValue).toBe(2000)
    expect(o.otherValue).toBe(-50)
  })

  test("rejects invalid sell price snapshot fields with RangeError", () => {
    const { c, p, pl, price } = makeFixture()
    expect(() => order({ id: "oSP3", token: "tok_sp3", profileId: "prof1", client: c, product: p, player: pl, price, markupPercent: 0, sellPriceLevelKey: "   " })).toThrow(RangeError)
    expect(() => order({ id: "oSP4", token: "tok_sp4", profileId: "prof1", client: c, product: p, player: pl, price, markupPercent: 0, reserveShareValue: -1 })).toThrow(RangeError)
    expect(() => order({ id: "oSP5", token: "tok_sp5", profileId: "prof1", client: c, product: p, player: pl, price, markupPercent: 0, profitShareValue: 1.5 })).toThrow(RangeError)
    expect(() => order({ id: "oSP6", token: "tok_sp6", profileId: "prof1", client: c, product: p, player: pl, price, markupPercent: 0, otherValue: Number.NaN })).toThrow(RangeError)
  })

  test("apply preserves the sell price snapshot fields", () => {
    const { c, p, pl, price } = makeFixture()
    const o = order({ id: "oSP7", token: "tok_sp7", profileId: "prof1", client: c, product: p, player: pl, price, markupPercent: 0, sellPriceLevelKey: "epic", reserveShareValue: 1000, profitShareValue: 2000, otherValue: 0 })
    const next = apply(o, "REQUEST_PAYMENT")
    expect(next.sellPriceLevelKey).toBe("epic")
    expect(next.reserveShareValue).toBe(1000)
    expect(next.profitShareValue).toBe(2000)
    expect(next.otherValue).toBe(0)
  })

  test("passes pricingTrace through unchanged", () => {
    const { c, p, pl, price } = makeFixture()
    const trace = { v: 1 as const, inputs: { costValue: 1, resolvedPercent: 0, markupLayer: "base" as const, markupMultiplierPercent: 10000, markupAdjustmentPercent: 0, guardPercent: 0, maxEffectivePercent: 5000 }, steps: [], effectivePercent: 0, finalPriceValue: 1, guardSurchargeValue: 0 }
    const o = order({ id: "oTR", token: "tok_tr", profileId: "prof1", client: c, product: p, player: pl, price, markupPercent: 0, pricingTrace: trace })
    expect(o.pricingTrace).toBe(trace)
    const on = order({ id: "oTN", token: "tok_tn", profileId: "prof1", client: c, product: p, player: pl, price, markupPercent: 0, pricingTrace: null })
    expect(on.pricingTrace).toBeNull()
  })

  test("Property: apply with REQUEST_PAYMENT on a CREATED order always yields AWAITING_PAYMENT and preserves id, client, product, player and price by reference.", () => {
    fc.assert(
      fc.property(fc.string({ minLength: 1 }).filter((s) => s.trim().length > 0), (sid) => {
        const c = client("c1")
        const p = product({ id: "p1", distributorId: "d1", name: "Topup", cost: money(10000, "USD"), game: "mlbb" })
        const pl = player("u1", "s1")
        const price = money(10000, "USD")
        const o = order({ id: sid, token: "tok_1", profileId: "prof1", client: c, product: p, player: pl, price ,
    markupPercent: 0,
  })
        const o2 = apply(o, "REQUEST_PAYMENT")
        expect(o2.status).toBe("AWAITING_PAYMENT")
        expect(o2.id).toBe(o.id)
        expect(o2.client).toBe(o.client)
        expect(o2.product).toBe(o.product)
        expect(o2.player).toBe(o.player)
        expect(o2.price).toBe(o.price)
      })
    )
  })
})

  test("order(...) defaults reserveOverflowValue to null when omitted", () => {
    const { c, p, pl, price } = makeFixture()
    const o = order({ id: "oRO1", token: "tok_ro1", profileId: "prof1", client: c, product: p, player: pl, price, markupPercent: 0 })
    expect(o.reserveOverflowValue).toBeNull()
  })

  test("order(...) throws on a negative or unsafe reserveOverflowValue", () => {
    const { c, p, pl, price } = makeFixture()
    expect(() => order({ id: "oRO2", token: "tok_ro2", profileId: "prof1", client: c, product: p, player: pl, price, markupPercent: 0, reserveOverflowValue: -1 })).toThrow(RangeError)
    expect(() => order({ id: "oRO3", token: "tok_ro3", profileId: "prof1", client: c, product: p, player: pl, price, markupPercent: 0, reserveOverflowValue: 1.5 })).toThrow(RangeError)
    expect(() => order({ id: "oRO4", token: "tok_ro4", profileId: "prof1", client: c, product: p, player: pl, price, markupPercent: 0, reserveOverflowValue: Number.MAX_SAFE_INTEGER + 1 })).toThrow(RangeError)
  })

  test("withReserveOverflow sets a positive value, sets null, returns a frozen new object, and does not mutate the original", () => {
    const { c, p, pl, price } = makeFixture()
    const o = order({ id: "oRO5", token: "tok_ro5", profileId: "prof1", client: c, product: p, player: pl, price, markupPercent: 0, reserveOverflowValue: 100 })
    const withPositive = withReserveOverflow(o, 250)
    expect(withPositive.reserveOverflowValue).toBe(250)
    expect(Object.isFrozen(withPositive)).toBe(true)
    expect(withPositive).not.toBe(o)
    expect(o.reserveOverflowValue).toBe(100)

    const withNull = withReserveOverflow(withPositive, null)
    expect(withNull.reserveOverflowValue).toBeNull()
    expect(Object.isFrozen(withNull)).toBe(true)
    expect(withPositive.reserveOverflowValue).toBe(250)

    expect(() => withReserveOverflow(o, -1)).toThrow(RangeError)
    expect(() => withReserveOverflow(o, 1.5)).toThrow(RangeError)
  })
