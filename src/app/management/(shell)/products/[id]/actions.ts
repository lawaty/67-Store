"use server"

import { redirect } from "next/navigation"
import { revalidatePath } from "next/cache"
import { serverApi } from "@/frontend/server"
import { adminGetOptional } from "@/frontend/admin"
import { ApiError } from "@/frontend/api"
import type {
  ProductPricingTierDto,
  ProductPricingViewDto,
  ProductSellPricesDto,
  SaveProductSellPricesInput,
} from "@/api/contracts"
import { percentFromAmount } from "@/shared/sell-price"
import { publishLiveChange } from "@/shared/live-events"
import { majorToValue, parsePositiveMajorToMilli } from "@/shared/money"

type SellPriceRow = SaveProductSellPricesInput["prices"][number]

export type SellPriceSubmitPayload = {
  levelKey: string
  costValue: number
  reserveValue: number
  profitValue: number
  priceValue: number
}

function recommendedRow(tier: ProductPricingTierDto): SellPriceRow {
  return {
    levelKey: tier.key,
    reservePercent: tier.recommended.reservePercent,
    profitPercent: tier.recommended.profitPercent,
    currency: tier.price.currency,
  }
}

export async function saveProductSellPrices(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "")
  const encodedId = encodeURIComponent(id)

  const pricingView = await adminGetOptional<ProductPricingViewDto>(
    `/api/admin/products/${encodedId}/pricing`,
  )
  if (!pricingView) {
    redirect(`/management/products/${id}?error=sell-prices`)
  }

  const prices = pricingView.tiers.map(recommendedRow)

  try {
    await (await serverApi()).put(`/api/admin/products/${encodedId}/sell-prices`, { prices })
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/management/login")
    redirect(`/management/products/${id}?error=sell-prices`)
  }

  revalidatePath(`/management/products/${id}`)
  publishLiveChange("products")
  redirect(`/management/products/${id}?ok=sell-prices`)
}

export async function saveProductSellPrice(
  id: string,
  payload: SellPriceSubmitPayload,
): Promise<void> {
  const encodedId = encodeURIComponent(id)

  const [pricingView, sellPrices] = await Promise.all([
    adminGetOptional<ProductPricingViewDto>(`/api/admin/products/${encodedId}/pricing`),
    adminGetOptional<ProductSellPricesDto>(`/api/admin/products/${encodedId}/sell-prices`),
  ])
  if (!pricingView) {
    redirect(`/management/products/${id}?error=sell-prices`)
  }
  const tier = pricingView.tiers.find((t) => t.key === payload.levelKey)
  if (!tier) {
    redirect(`/management/products/${id}?error=sell-prices`)
  }
  if (payload.costValue !== tier.recommended.costValue) {
    redirect(`/management/products/${id}?error=sell-price-cost-stale`)
  }
  if (payload.costValue <= 0) {
    redirect(`/management/products/${id}?error=sell-price-cost`)
  }

  const confirmedByKey = new Map((sellPrices?.prices ?? []).map((price) => [price.levelKey, price]))
  const submitted: SellPriceRow = {
    levelKey: payload.levelKey,
    reservePercent: percentFromAmount(payload.reserveValue, payload.costValue),
    profitPercent: percentFromAmount(payload.profitValue, payload.costValue),
    currency: tier.price.currency,
  }

  const prices: SellPriceRow[] = []
  for (const t of pricingView.tiers) {
    if (t.key === payload.levelKey) {
      prices.push(submitted)
      continue
    }
    const confirmed = confirmedByKey.get(t.key)
    if (confirmed) {
      prices.push({
        levelKey: confirmed.levelKey,
        reservePercent: confirmed.reservePercent,
        profitPercent: confirmed.profitPercent,
        currency: confirmed.currency,
      })
    }
  }

  try {
    await (await serverApi()).put(`/api/admin/products/${encodedId}/sell-prices`, { prices })
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/management/login")
    redirect(`/management/products/${id}?error=sell-prices`)
  }

  revalidatePath(`/management/products/${id}`)
  publishLiveChange("products")
  redirect(`/management/products/${id}?ok=sell-prices`)
}


export async function saveProductReserveCeiling(productId: string, formData: FormData): Promise<void> {
  const ceilingRaw = String(formData.get("ceiling") ?? "").trim()
  let body: { ceilingValue: number | null }

  if (ceilingRaw === "") {
    body = { ceilingValue: null }
  } else {
    const value = Number(ceilingRaw)
    if (!Number.isFinite(value) || value < 0) {
      redirect(`/management/products/${productId}?error=reserve-ceiling`)
    }
    const ceilingValue = majorToValue(value, "EGP")
    if (!Number.isSafeInteger(ceilingValue) || ceilingValue < 0) {
      redirect(`/management/products/${productId}?error=reserve-ceiling`)
    }
    body = { ceilingValue }
  }

  try {
    await (await serverApi()).put(`/api/admin/products/${encodeURIComponent(productId)}/reserve`, body)
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/management/login")
    redirect(`/management/products/${productId}?error=reserve-ceiling`)
  }

  revalidatePath(`/management/products/${productId}`)
  revalidatePath("/management/treasury")
  publishLiveChange("products")
  publishLiveChange("treasury")
  redirect(`/management/products/${productId}?ok=reserve-ceiling`)
}

export async function adjustProductReserve(productId: string, formData: FormData): Promise<void> {
  const action = String(formData.get("action") ?? "")
  const valueRaw = String(formData.get("value") ?? "").trim()
  const noteRaw = String(formData.get("note") ?? "").trim()

  if (action !== "reserve" && action !== "release") {
    redirect(`/management/products/${productId}?error=reserve-adjust`)
  }

  const valueMilli = parsePositiveMajorToMilli(valueRaw)
  if (valueMilli === null) {
    redirect(`/management/products/${productId}?error=reserve-adjust`)
  }

  if (noteRaw.length > 255) {
    redirect(`/management/products/${productId}?error=reserve-adjust`)
  }

  const body: { action: "reserve" | "release"; value: number; note?: string } = {
    action,
    value: valueMilli,
  }
  if (noteRaw !== "") body.note = noteRaw

  try {
    await (await serverApi()).post(`/api/admin/products/${encodeURIComponent(productId)}/reserve/adjust`, body)
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/management/login")
    redirect(`/management/products/${productId}?error=reserve-adjust`)
  }

  revalidatePath(`/management/products/${productId}`)
  revalidatePath("/management/treasury")
  publishLiveChange("products")
  publishLiveChange("treasury")
  redirect(`/management/products/${productId}?ok=reserve-adjust`)
}
