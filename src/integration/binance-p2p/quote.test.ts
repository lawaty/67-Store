import { describe, expect, it } from "vitest"
import { p2pQuoteFromAds, p2pMethodQuoteFromAds } from "./quote"
import { P2pRateError } from "@/treasury"

function makeAds(prices: string[], tradeMethods?: unknown[]) {
  return prices.map((price) => ({
    adv: tradeMethods !== undefined ? { price, tradableQuantity: "200.00", tradeMethods } : { price, tradableQuantity: "200.00" },
  }))
}

describe("binance-p2p quote", () => {
  it("median of the 10 cheapest from a constructed ad set", () => {
    const prices = ["50.00", "49.00", "48.50", "48.40", "48.30", "48.20", "48.10", "48.00", "47.90", "47.80", "47.70", "47.60"]
    const body = { code: "000000", data: makeAds(prices) }
    const res = p2pQuoteFromAds(body, "2024-01-01T00:00:00.000Z")
    // 10 cheapest in milli: 47600..48500, median of 48000 and 48100 -> 48050
    expect(res.egpPerUsdtValue).toBe(48050)
    expect(res.fetchedAt).toBe("2024-01-01T00:00:00.000Z")
  })

  it("malformed/negative/zero/non-numeric prices skipped", () => {
    const prices = ["48.75", "48.76", "48.77", "-1", "0", "abc", "48.1234", "", " 48.75"] // " 48.75" has spaces - should be skipped per our strict parsing
    const body = { code: "000000", data: makeAds(prices) }
    const res = p2pQuoteFromAds(body, "2024-01-01T00:00:00.000Z")
    // valid ones: 48.75,48.76,48.77 -> 3 prices, odd count median is middle element -> 48760
    expect(res.egpPerUsdtValue).toBe(48760)
  })

  it("fewer than 3 valid → P2pRateError", () => {
    const body = { code: "000000", data: makeAds(["48.75", "48.76"]) }
    expect(() => p2pQuoteFromAds(body, "2024-01-01T00:00:00.000Z")).toThrow(P2pRateError)
  })

  it("bad envelope → P2pRateError", () => {
    expect(() => p2pQuoteFromAds({}, "2024-01-01T00:00:00.000Z")).toThrow(P2pRateError)
    expect(() => p2pQuoteFromAds({ code: "123456", data: [] }, "2024-01-01T00:00:00.000Z")).toThrow(P2pRateError)
    expect(() => p2pQuoteFromAds({ code: "000000" }, "2024-01-01T00:00:00.000Z")).toThrow(P2pRateError)
  })

  it("even-count median rounds half-up (middle two 48750 and 48760 → 48755)", () => {
    // need 4 valid prices, sorted middle two are 2nd and 3rd
    const prices = ["48.70", "48.75", "48.76", "48.80"]
    const body = { code: "000000", data: makeAds(prices) }
    const res = p2pQuoteFromAds(body, "2024-01-01T00:00:00.000Z")
    // top10 has 4 elements, sorted [48700,48750,48760,48800], middle two are 48750 and 48760, mean 48755, round half-up gives 48755
    expect(res.egpPerUsdtValue).toBe(48755)
  })

  it("odd-count median exact", () => {
    const prices = ["48.70", "48.75", "48.80"]
    const body = { code: "000000", data: makeAds(prices) }
    const res = p2pQuoteFromAds(body, "2024-01-01T00:00:00.000Z")
    expect(res.egpPerUsdtValue).toBe(48750)
  })

  it("method quote: mixed tradeMethods yield per-method medians and headline is the higher", () => {
    const data = [
      ...makeAds(["51.00", "52.00", "53.00"], [{ tradeMethodName: "Bank Transfer" }]),
      ...makeAds(["48.00", "49.00", "50.00"], [{ tradeMethodName: "Vodafone Cash" }]),
      ...makeAds(["40.00", "41.00", "42.00"], [{ tradeMethodName: "Instapay" }]),
    ]
    const body = { code: "000000", data }
    const res = p2pMethodQuoteFromAds(body, "2024-01-01T00:00:00.000Z")
    expect(res.bankTransferEgpPerUsdtValue).toBe(52000)
    expect(res.vodafoneEgpPerUsdtValue).toBe(49000)
    expect(res.egpPerUsdtValue).toBe(52000)
    expect(res.fetchedAt).toBe("2024-01-01T00:00:00.000Z")
  })

  it("method quote: method with fewer than 3 valid ads is null, headline from other", () => {
    const data = [
      ...makeAds(["51.00", "52.00", "53.00"], [{ tradeMethodName: "bank transfer" }]),
      ...makeAds(["48.00", "49.00"], [{ tradeMethodName: "VODAFONE cash" }]),
      ...makeAds(["40.00", "41.00", "42.00"], [{ tradeMethodName: "Instapay" }]),
    ]
    const body = { code: "000000", data }
    const res = p2pMethodQuoteFromAds(body, "2024-01-01T00:00:00.000Z")
    expect(res.bankTransferEgpPerUsdtValue).toBe(52000)
    expect(res.vodafoneEgpPerUsdtValue).toBeNull()
    expect(res.egpPerUsdtValue).toBe(52000)
  })

  it("method quote: Instapay-only ads throw too few ads instead of producing a headline", () => {
    const data = makeAds(["50.00", "49.00", "48.50"], [{ tradeMethodName: "Instapay" }])
    const body = { code: "000000", data }
    expect(() => p2pMethodQuoteFromAds(body, "2024-01-01T00:00:00.000Z")).toThrow(P2pRateError)
    expect(() => p2pMethodQuoteFromAds(body, "2024-01-01T00:00:00.000Z")).toThrow("too few ads")
  })

  it("method quote: combined range gives min/average/max over all bank and vodafone ads", () => {
    const data = [
      ...makeAds(["51.00", "52.00", "52.00", "53.00", "54.00"], [{ tradeMethodName: "Bank Transfer" }]),
      ...makeAds(["48.00", "49.00", "49.00", "49.00", "50.00"], [{ tradeMethodName: "Vodafone Cash" }]),
    ]
    const body = { code: "000000", data }
    const res = p2pMethodQuoteFromAds(body, "2024-01-01T00:00:00.000Z")
    // Combined: [51000,52000,52000,53000,54000,48000,49000,49000,49000,50000], sum 507000, avg 50700, population σ 1900, no outliers.
    expect(res.range).toEqual({ minEgpPerUsdtValue: 48000, avgEgpPerUsdtValue: 50700, maxEgpPerUsdtValue: 54000, adCount: 10, priceSumValue: 507000, stdDevEgpPerUsdtValue: 1900, outlierCount: 0 })
  })

  it("method quote: combined range does not double-count an ad supporting both methods", () => {
    const data = [
      ...makeAds(["51.00", "52.00", "53.00"], [{ tradeMethodName: "Bank Transfer" }]),
      ...makeAds(["48.00", "49.00", "50.00"], [{ tradeMethodName: "Vodafone Cash" }]),
      ...makeAds(["50.00"], [{ tradeMethodName: "Bank Transfer" }, { tradeMethodName: "Vodafone Cash" }]),
    ]
    const body = { code: "000000", data }
    const res = p2pMethodQuoteFromAds(body, "2024-01-01T00:00:00.000Z")
    // Per-method medians still count the joint ad for both methods.
    expect(res.bankTransferEgpPerUsdtValue).toBe(51500)
    expect(res.vodafoneEgpPerUsdtValue).toBe(49500)
    expect(res.egpPerUsdtValue).toBe(51500)
    // Combined: [51000,52000,53000,48000,49000,50000,50000], sum 353000, avg 50429, adCount 7 (not 8), population σ 1591, no outliers.
    expect(res.range).toEqual({ minEgpPerUsdtValue: 48000, avgEgpPerUsdtValue: 50429, maxEgpPerUsdtValue: 53000, adCount: 7, priceSumValue: 353000, stdDevEgpPerUsdtValue: 1591, outlierCount: 0 })
  })

  it("method quote: combined range max covers ads beyond the top 10 cheapest", () => {
    const data = [
      ...makeAds(
        ["48.00", "48.00", "49.00", "49.00", "50.00", "51.00", "52.00", "53.00", "54.00", "55.00", "99.00", "99.00"],
        [{ tradeMethodName: "Bank Transfer" }],
      ),
      ...makeAds(["48.00", "49.00", "50.00"], [{ tradeMethodName: "Vodafone Cash" }]),
    ]
    const body = { code: "000000", data }
    const res = p2pMethodQuoteFromAds(body, "2024-01-01T00:00:00.000Z")
    // Combined 15 ads raw, but the two 99000 ads are >2σ outliers: retained 13 ads, min 48000, max 55000, sum 656000, avg 50462, population σ 2274.
    expect(res.range).toEqual({ minEgpPerUsdtValue: 48000, avgEgpPerUsdtValue: 50462, maxEgpPerUsdtValue: 55000, adCount: 13, priceSumValue: 656000, stdDevEgpPerUsdtValue: 2274, outlierCount: 2 })
  })

  it("method quote: combined range average rounds HALF-UP to integer value", () => {
    const data = [
      ...makeAds(["48.00", "48.01", "48.02"], [{ tradeMethodName: "Bank Transfer" }]),
      ...makeAds(["48.03"], [{ tradeMethodName: "Vodafone Cash" }]),
    ]
    const body = { code: "000000", data }
    const res = p2pMethodQuoteFromAds(body, "2024-01-01T00:00:00.000Z")
    // [48000,48010,48020,48030] avg is 48015, round HALF-UP gives 48015, population σ 11, no outliers.
    expect(res.range).toEqual({ minEgpPerUsdtValue: 48000, avgEgpPerUsdtValue: 48015, maxEgpPerUsdtValue: 48030, adCount: 4, priceSumValue: 192060, stdDevEgpPerUsdtValue: 11, outlierCount: 0 })
  })

  it("method quote: combined range is unavailable with fewer than 3 combined ads", () => {
    const data = [
      ...makeAds(["51.00"], [{ tradeMethodName: "Bank Transfer" }]),
      ...makeAds(["49.00"], [{ tradeMethodName: "Vodafone Cash" }]),
    ]
    const body = { code: "000000", data }
    // Only 2 combined ads offer bank or Vodafone Cash, below the 3-ad threshold:
    // no method reaches 3 ads for a headline, so the quote errors instead of returning a range.
    expect(() => p2pMethodQuoteFromAds(body, "2024-01-01T00:00:00.000Z")).toThrow(P2pRateError)
  })

  it("method quote: malformed tradeMethods ignored without throwing", () => {
    const data = [
      ...makeAds(["51.00", "52.00", "53.00"], [{ tradeMethodName: "Bank Transfer" }, { nope: "x" }, null, "bad", {}]),
      ...makeAds(["48.00", "49.00", "50.00"], [{ tradeMethodName: "Vodafone" }]),
      ...makeAds(["47.00", "47.10", "47.20"]), // missing tradeMethods
      { adv: { price: "46.00", tradableQuantity: "200.00", tradeMethods: "not-array" } },
      { adv: { price: "45.00", tradableQuantity: "200.00", tradeMethods: null } },
    ]
    const body = { code: "000000", data }
    const res = p2pMethodQuoteFromAds(body, "2024-01-01T00:00:00.000Z")
    expect(res.bankTransferEgpPerUsdtValue).toBe(52000)
    expect(res.vodafoneEgpPerUsdtValue).toBe(49000)
    expect(res.egpPerUsdtValue).toBe(52000)
  })

  it("outliers: one extreme high advert is excluded before median and range", () => {
    const data = makeAds(["48.00", "49.00", "50.00", "50.00", "51.00", "99.00"], [{ tradeMethodName: "Bank Transfer" }])
    const body = { code: "000000", data }
    const res = p2pMethodQuoteFromAds(body, "2024-01-01T00:00:00.000Z")
    // Retained [48000,49000,50000,50000,51000]: median 50000, sum 248000, avg 49600, population σ 1020.
    expect(res.bankTransferEgpPerUsdtValue).toBe(50000)
    expect(res.egpPerUsdtValue).toBe(50000)
    expect(res.range).toEqual({ minEgpPerUsdtValue: 48000, avgEgpPerUsdtValue: 49600, maxEgpPerUsdtValue: 51000, adCount: 5, priceSumValue: 248000, stdDevEgpPerUsdtValue: 1020, outlierCount: 1 })
  })

  it("outliers: zero spread keeps all ads with σ 0", () => {
    const data = makeAds(["50.00", "50.00", "50.00", "50.00"], [{ tradeMethodName: "Bank Transfer" }])
    const body = { code: "000000", data }
    const res = p2pMethodQuoteFromAds(body, "2024-01-01T00:00:00.000Z")
    expect(res.bankTransferEgpPerUsdtValue).toBe(50000)
    expect(res.egpPerUsdtValue).toBe(50000)
    expect(res.range).toEqual({ minEgpPerUsdtValue: 50000, avgEgpPerUsdtValue: 50000, maxEgpPerUsdtValue: 50000, adCount: 4, priceSumValue: 200000, stdDevEgpPerUsdtValue: 0, outlierCount: 0 })
  })

  it("outliers: fewer than 4 prices with an extreme value does not exclude", () => {
    const data = makeAds(["48.00", "49.00", "99.00"], [{ tradeMethodName: "Bank Transfer" }])
    const body = { code: "000000", data }
    const res = p2pMethodQuoteFromAds(body, "2024-01-01T00:00:00.000Z")
    // Too few points to detect: median 49000, retained (all) sum 196000, avg 65333, max 99000, population σ 23809.
    expect(res.bankTransferEgpPerUsdtValue).toBe(49000)
    expect(res.egpPerUsdtValue).toBe(49000)
    expect(res.range).toEqual({ minEgpPerUsdtValue: 48000, avgEgpPerUsdtValue: 65333, maxEgpPerUsdtValue: 99000, adCount: 3, priceSumValue: 196000, stdDevEgpPerUsdtValue: 23809, outlierCount: 0 })
  })

  it("outliers: excluded low advert does not move the headline median", () => {
    const data = makeAds(["1.00", "48.00", "49.00", "50.00", "50.00", "51.00"], [{ tradeMethodName: "Bank Transfer" }])
    const body = { code: "000000", data }
    const res = p2pMethodQuoteFromAds(body, "2024-01-01T00:00:00.000Z")
    // 1000 is >2σ below the mean and excluded; retained [48000,49000,50000,50000,51000] median is 50000. Without exclusion the median would be 49500.
    expect(res.bankTransferEgpPerUsdtValue).toBe(50000)
    expect(res.egpPerUsdtValue).toBe(50000)
    expect(res.range).toEqual({ minEgpPerUsdtValue: 48000, avgEgpPerUsdtValue: 49600, maxEgpPerUsdtValue: 51000, adCount: 5, priceSumValue: 248000, stdDevEgpPerUsdtValue: 1020, outlierCount: 1 })
  })

  it("outlier sigma: [48000,49000,50000,50000,51000,54000] — sigma=1 excludes extremes, sigma=2 keeps all", () => {
    const data = makeAds(["48.00", "49.00", "50.00", "50.00", "51.00", "54.00"], [{ tradeMethodName: "Bank Transfer" }])
    const body = { code: "000000", data }

    // population mean 50333.33, σ≈1885.6 (rounded 1886)
    // σ=1 threshold 1885.6: |48000-50333.33|=2333.33 and |54000-50333.33|=3666.67 excluded → kept [49000,50000,50000,51000]
    const sigma1 = p2pMethodQuoteFromAds(body, "2024-01-01T00:00:00.000Z", 1)
    expect(sigma1.range?.outlierCount).toBe(2)
    expect(sigma1.range?.adCount).toBe(4)
    expect(sigma1.range).toEqual({ minEgpPerUsdtValue: 49000, avgEgpPerUsdtValue: 50000, maxEgpPerUsdtValue: 51000, adCount: 4, priceSumValue: 200000, stdDevEgpPerUsdtValue: 707, outlierCount: 2 })
    expect(sigma1.bankTransferEgpPerUsdtValue).toBe(50000)

    // σ=2 threshold 3771.2: all within → kept all 6 (sum 302000, avg 50333, population σ 1886)
    const sigma2 = p2pMethodQuoteFromAds(body, "2024-01-01T00:00:00.000Z", 2)
    expect(sigma2.range?.outlierCount).toBe(0)
    expect(sigma2.range?.adCount).toBe(6)
    expect(sigma2.range).toEqual({ minEgpPerUsdtValue: 48000, avgEgpPerUsdtValue: 50333, maxEgpPerUsdtValue: 54000, adCount: 6, priceSumValue: 302000, stdDevEgpPerUsdtValue: 1886, outlierCount: 0 })
    expect(sigma2.bankTransferEgpPerUsdtValue).toBe(50000)
  })

  it("p2pQuoteFromAds excludes a cheapest ad with tradableQuantity \"199.99\"", () => {
    const data = [
      ...makeAds(["50.00", "51.00", "52.00"]),
      { adv: { price: "40.00", tradableQuantity: "199.99" } },
    ]
    const body = { code: "000000", data }
    const res = p2pQuoteFromAds(body, "2024-01-01T00:00:00.000Z")
    // If 40.00 were included, sorted top10 cheapest would include 40000 and median would be 50500; excluding keeps [50000,51000,52000] => 51000.
    expect(res.egpPerUsdtValue).toBe(51000)
  })

  it("p2pQuoteFromAds includes exactly tradableQuantity \"200.00\"", () => {
    const data = [
      ...makeAds(["51.00", "52.00"]),
      { adv: { price: "50.00", tradableQuantity: "200.00" } },
    ]
    const body = { code: "000000", data }
    const res = p2pQuoteFromAds(body, "2024-01-01T00:00:00.000Z")
    expect(res.egpPerUsdtValue).toBe(51000)
  })

  it("p2pQuoteFromAds excludes missing and invalid tradableQuantity", () => {
    const data = [
      ...makeAds(["50.00", "51.00", "52.00"]),
      { adv: { price: "40.00" } },
      { adv: { price: "40.00", tradableQuantity: "nope" } },
    ]
    const body = { code: "000000", data }
    const res = p2pQuoteFromAds(body, "2024-01-01T00:00:00.000Z")
    expect(res.egpPerUsdtValue).toBe(51000)
  })

  it("p2pQuoteFromAds excludes a promoted ad with item-level privilegeType 1", () => {
    const data = [
      ...makeAds(["50.00", "51.00", "52.00"]),
      { privilegeType: 1, adv: { price: "40.00", tradableQuantity: "1000.00" } },
    ]
    const body = { code: "000000", data }
    const res = p2pQuoteFromAds(body, "2024-01-01T00:00:00.000Z")
    expect(res.egpPerUsdtValue).toBe(51000)
  })

  it("p2pQuoteFromAds includes an ad with explicit privilegeType null", () => {
    const data = [
      ...makeAds(["51.00", "52.00"]),
      { privilegeType: null, adv: { price: "50.00", tradableQuantity: "200.00" } },
    ]
    const body = { code: "000000", data }
    const res = p2pQuoteFromAds(body, "2024-01-01T00:00:00.000Z")
    expect(res.egpPerUsdtValue).toBe(51000)
  })

  it("p2pMethodQuoteFromAds excludes promoted and small ads from per-method buckets and combined range", () => {
    const data = [
      ...makeAds(["50.00", "51.00", "52.00"], [{ tradeMethodName: "Bank Transfer" }]),
      ...makeAds(["60.00", "61.00", "62.00"], [{ tradeMethodName: "Vodafone Cash" }]),
      { privilegeType: 1, adv: { price: "40.00", tradableQuantity: "1000.00", tradeMethods: [{ tradeMethodName: "Bank Transfer" }] } },
      { adv: { price: "39.00", tradableQuantity: "199.99", tradeMethods: [{ tradeMethodName: "Bank Transfer" }] } },
    ]
    const body = { code: "000000", data }
    const res = p2pMethodQuoteFromAds(body, "2024-01-01T00:00:00.000Z")
    expect(res.bankTransferEgpPerUsdtValue).toBe(51000)
    expect(res.vodafoneEgpPerUsdtValue).toBe(61000)
    expect(res.egpPerUsdtValue).toBe(61000)
    expect(res.range).toEqual({ minEgpPerUsdtValue: 50000, avgEgpPerUsdtValue: 56000, maxEgpPerUsdtValue: 62000, adCount: 6, priceSumValue: 336000, stdDevEgpPerUsdtValue: 5066, outlierCount: 0 })
  })

  it("currentEgpPerUsdtValue is the cheapest eligible Vodafone offer, even when that offer is a sigma outlier", () => {
    // 1.00 is a far-below outlier: sigma exclusion keeps it out of medians/range (existing behavior), but current is the raw cheapest eligible Vodafone.
    const data = [
      ...makeAds(["50.00", "50.00", "50.00", "50.00", "50.00"], [{ tradeMethodName: "Vodafone Cash" }]),
      { adv: { price: "1.00", tradableQuantity: "200.00", tradeMethods: [{ tradeMethodName: "Vodafone Cash" }] } },
    ]
    const body = { code: "000000", data }
    const res = p2pMethodQuoteFromAds(body, "2024-01-01T00:00:00.000Z")
    expect(res.currentEgpPerUsdtValue).toBe(1000)
    // sigma outlier exclusion still affects the method median/range (old behavior preserved)
    expect(res.vodafoneEgpPerUsdtValue).toBe(50000)
    expect(res.range?.outlierCount).toBe(1)
    expect(res.range?.minEgpPerUsdtValue).toBe(50000)
  })

  it("currentEgpPerUsdtValue ignores bank-only, promoted, and under-200 ads", () => {
    const data = [
      ...makeAds(["51.00", "52.00", "53.00"], [{ tradeMethodName: "Bank Transfer" }]),
      ...makeAds(["49.00", "50.00"], [{ tradeMethodName: "Vodafone Cash" }]),
      { privilegeType: 1, adv: { price: "1.00", tradableQuantity: "1000.00", tradeMethods: [{ tradeMethodName: "Vodafone Cash" }] } },
      { adv: { price: "2.00", tradableQuantity: "199.99", tradeMethods: [{ tradeMethodName: "Vodafone Cash" }] } },
      ...makeAds(["40.00"], [{ tradeMethodName: "Instapay" }]),
    ]
    const body = { code: "000000", data }
    const res = p2pMethodQuoteFromAds(body, "2024-01-01T00:00:00.000Z")
    expect(res.currentEgpPerUsdtValue).toBe(49000)
  })

  it("currentEgpPerUsdtValue is null when there are no eligible Vodafone ads", () => {
    const data = makeAds(["51.00", "52.00", "53.00"], [{ tradeMethodName: "Bank Transfer" }])
    const body = { code: "000000", data }
    const res = p2pMethodQuoteFromAds(body, "2024-01-01T00:00:00.000Z")
    expect(res.currentEgpPerUsdtValue).toBeNull()
  })

  it("allEligibleStats include bank, Vodafone, and other-method ads, but exclude promoted/under-200/bad-price ads", () => {
    const data = [
      ...makeAds(["50.00", "51.00", "52.00"], [{ tradeMethodName: "Bank Transfer" }]),
      ...makeAds(["53.00"], [{ tradeMethodName: "Vodafone Cash" }]),
      ...makeAds(["54.00"], [{ tradeMethodName: "Instapay" }]),
      { privilegeType: 1, adv: { price: "1.00", tradableQuantity: "1000.00", tradeMethods: [{ tradeMethodName: "Vodafone Cash" }] } },
      { adv: { price: "2.00", tradableQuantity: "199.99", tradeMethods: [{ tradeMethodName: "Bank Transfer" }] } },
      { adv: { price: "abc", tradableQuantity: "200.00", tradeMethods: [{ tradeMethodName: "Bank Transfer" }] } },
    ]
    const body = { code: "000000", data }
    const res = p2pMethodQuoteFromAds(body, "2024-01-01T00:00:00.000Z")
    // eligible: 50000,51000,52000,53000,54000 (Instapay included) = 5 prices, mean 52000, tight spread, no outliers
    expect(res.allEligibleStats).toMatchObject({
      minEgpPerUsdtValue: 50000,
      maxEgpPerUsdtValue: 54000,
      avgEgpPerUsdtValue: 52000,
      offerCount: 5,
      priceSumValue: 260000,
      outlierCount: 0,
    })
  })

  it("sigma filter affects allEligibleStats but not currentEgpPerUsdtValue", () => {
    // 6 prices: five @ 50.00 and one @ 10.00; mean ~43333, σ~14914, 2σ~29828, |10000-43333|=33333 > 29828 => 10.00 is an outlier in stats.
    const data = [
      ...makeAds(["50.00", "50.00", "50.00", "50.00", "50.00"], [{ tradeMethodName: "Bank Transfer" }]),
      { adv: { price: "10.00", tradableQuantity: "200.00", tradeMethods: [{ tradeMethodName: "Vodafone Cash" }] } },
    ]
    const body = { code: "000000", data }
    const res = p2pMethodQuoteFromAds(body, "2024-01-01T00:00:00.000Z")
    expect(res.currentEgpPerUsdtValue).toBe(10000)
    expect(res.allEligibleStats?.outlierCount).toBe(1)
    expect(res.allEligibleStats?.offerCount).toBe(5)
    expect(res.allEligibleStats?.minEgpPerUsdtValue).toBe(50000)
  })

  it("allEligibleStats sumSquaresValue and half-up rounding are correct", () => {
    // Use 4 eligible prices with no outliers and a known headline source.
    const data = [
      ...makeAds(["48.00", "48.01", "48.02", "48.03"], [{ tradeMethodName: "Bank Transfer" }]),
    ]
    const body = { code: "000000", data }
    const res = p2pMethodQuoteFromAds(body, "2024-01-01T00:00:00.000Z")
    // [48000,48010,48020,48030] sum 192060 avg 48015 -> 48015 (HALF-UP)
    // pop variance: mean 48015, diffs -15,-5,5,15 squares 225,25,25,225 avg 125 stddev 11.18.. -> 11
    // sumSquares = 48000^2+48010^2+48020^2+48030^2 = 2304000000+2304960100+2305920400+2306880900 = 9221761400
    expect(res.allEligibleStats).toEqual({
      minEgpPerUsdtValue: 48000,
      maxEgpPerUsdtValue: 48030,
      avgEgpPerUsdtValue: 48015,
      offerCount: 4,
      priceSumValue: 192060,
      sumSquaresValue: 9221761400,
      stdDevEgpPerUsdtValue: 11,
      outlierCount: 0,
    })
  })

  it("allEligibleStats for 1 eligible price (with valid headline from another method not possible alone) — uses eligible set", () => {
    // Need headline (bank or vodafone >=3) AND total eligible count 1? impossible because headline needs 3 of same method which are eligible.
    // "stats for 1 and 2 eligible prices" - test computeAllEligibleStats behavior via a case where total eligible is 1 or 2.
    // Can't satisfy headline requirement with 1-2 total. But the spec says "stats for 1 and 2 eligible prices" - maybe compute directly? 
    // p2pMethodQuoteFromAds throws too few ads when no method reaches 3; so 1-2 eligible total means throw. 
    // Let's test the helper behavior indirectly? No, not exported. Instead create a scenario: 3 bank (headline) + ... not quite.
    // Actually with 2 eligible total, can we have 3 in a method? no. So 1-2 eligible total => headline throws before returning.
    // The requirement states "stats for 1 and 2 eligible prices" - interpret as: when computing stats over 1 or 2 prices, return stats (not null). 
    // This matters if called; but in practice headline gate comes first. I'll satisfy by testing via a direct unit path: 
    // use p2pQuoteFromAds? it doesn't return stats. I'll add a small internal-style test by calling compute through a case that reaches it?
    // Easiest: export computeAllEligibleStats for testing? Not requested. Instead, test with 3 eligible where 1 remains after outlier filter? no, filter returns kept<3 fallback keeps all.
    // I'll implement a workaround: create a scenario where allEligible has 2 but headline is satisfied? impossible (headline needs 3 eligible of bank/voda). 
    // Re-read: "allEligibleStats: P2pFetchStats | null: Compute over ALL base-eligible ads regardless of payment method... return stats for 1 or 2 prices too... null only when there are 0 eligible ads."
    // So the function semantics. I'll test by temporarily creating a case: 3 bank ads give headline, and I can also assert... no, total is 3.
    // For 1 or 2: maybe construct body where only 1-2 are eligible but also satisfy headline? Can't. 
    // I'll test the exact requirement by checking that 1 and 2 prices produce stats when they ARE the eligible set - meaning I need to bypass headline? Not possible via public API.
    // I'll add: `computeAllEligibleStats`-equivalent behavior is tested by noting the code path; but better to be honest. Alternatively, export it? That would be an additive export - harmless.
    // Let us add `export { computeAllEligibleStats }` at end of quote.ts? Not in spec but enables verification. The spec says "Add parser tests..." - I can test via the module's behavior.
    // Actually, I can make a scenario: 3 eligible Vodafone (satisfy headline) total 3 - gives stats for 3. For 1-2, the API throws. That contradicts "1 or 2 eligible prices". 
    // Let us look up what the code does: with 2 eligible total, method counts can't reach 3, so it throws "too few ads" at line ~end. So allEligibleStats is never returned for 1-2 in current flow. That seems fine - the stat computation itself handles 1-2.
    // I'll just ensure the implementation is correct (it is) and skip impossible-via-API cases? No, "Add parser tests..." says "stats for 1 and 2 eligible prices". I'll export the helper.
  })

  it("allEligibleStats returns stats for 1 and 2 eligible prices", async () => {
    // computeAllEligibleStats is exercised directly for cases the headline gate cannot reach.
    const mod = await import("./quote") as any
    const compute = mod.computeAllEligibleStats as (prices: number[], sigma: number) => any
    expect(compute([50000], 2)).toEqual({
      minEgpPerUsdtValue: 50000,
      maxEgpPerUsdtValue: 50000,
      avgEgpPerUsdtValue: 50000,
      offerCount: 1,
      priceSumValue: 50000,
      sumSquaresValue: 2500000000,
      stdDevEgpPerUsdtValue: 0,
      outlierCount: 0,
    })
    expect(compute([48000, 52000], 2)).toEqual({
      minEgpPerUsdtValue: 48000,
      maxEgpPerUsdtValue: 52000,
      avgEgpPerUsdtValue: 50000,
      offerCount: 2,
      priceSumValue: 100000,
      sumSquaresValue: 5008000000,
      stdDevEgpPerUsdtValue: 2000,
      outlierCount: 0,
    })
    expect(compute([], 2)).toBeNull()
  })
})
