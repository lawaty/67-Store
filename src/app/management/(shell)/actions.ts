"use server"

/**
 * Handles the admin catalogue-sync form post, redirects unauthenticated requests
 * to login, and revalidates the home and management routes after success.
 */

import { redirect } from "next/navigation"
import { revalidatePath } from "next/cache"
import { serverApi } from "@/frontend/server"
import { ApiError } from "@/frontend/api"
import { percentFromDisplay } from "@/shared/percent"
import { publishLiveChange } from "@/shared/live-events"

export async function refreshCatalogue(): Promise<void> {
  try {
    await (await serverApi()).post("/api/admin/sync")
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/management/login")
    throw error
  }

  revalidatePath("/management/products")
  publishLiveChange("products")
  redirect("/management/products")
}

export async function saveBaseMarkup(formData: FormData): Promise<void> {
  const markupPercent = Number(String(formData.get("markupPercent") ?? ""))

  try {
    await (await serverApi()).post("/api/admin/markup", { markupPercent })
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/management/login")
    throw error
  }

  revalidatePath("/management")
  publishLiveChange("settings")
  publishLiveChange("products")
  redirect("/management")
}

export async function saveCoinIndexCap(formData: FormData): Promise<void> {
  const percent = Number(String(formData.get("coinIndexCapPercent") ?? ""))
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
    throw new Error("invalid coin index cap percent")
  }
  const coinIndexCapPercent = percentFromDisplay(percent)

  try {
    await (await serverApi()).post("/api/admin/settings/coin-index-cap", { coinIndexCapPercent })
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/management/login")
    throw error
  }

  revalidatePath("/management")
  publishLiveChange("settings")
  publishLiveChange("treasury")
  redirect("/management")
}

export async function saveVipCurve(formData: FormData): Promise<void> {
  const levels = formData.getAll("levelKey").map((key, i) => ({
    key: String(key),
    title: String(formData.getAll("levelTitle")[i] ?? ""),
    coins: String(formData.getAll("levelCoins")[i] ?? ""),
    percent: String(formData.getAll("levelPercent")[i] ?? ""),
    icon: String(formData.getAll("levelIcon")[i] ?? ""),
    color: String(formData.getAll("levelColor")[i] ?? ""),
  }))

  try {
    await (await serverApi()).post("/api/admin/settings/vip-curve", { levels })
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/management/login")
    throw error
  }

  revalidatePath("/management")
  revalidatePath("/management/levels")
  publishLiveChange("settings")
  redirect("/management/levels")
}

export async function saveP2pSettings(formData: FormData): Promise<void> {
  const windowHours = Number(String(formData.get("windowHours") ?? ""))
  const syncIntervalSeconds = Number(String(formData.get("syncIntervalSeconds") ?? ""))
  const outlierSigma = Number(String(formData.get("outlierSigma") ?? ""))

  try {
    await (await serverApi()).post("/api/admin/settings/p2p", { windowHours, syncIntervalSeconds, outlierSigma })
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/management/login")
    throw error
  }

  revalidatePath("/management")
  publishLiveChange("settings")
  publishLiveChange("treasury")
  redirect("/management")
}

export async function priceAllCatalogue(): Promise<void> {
  let result: { products?: number } | null = null
  try {
    result = await (await serverApi()).post("/api/admin/products/sell-prices/price-all")
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/management/login")
    redirect("/management/products?error=priced-all")
  }

  revalidatePath("/management/products")
  publishLiveChange("products")
  const count = typeof result?.products === "number" ? String(result.products) : "0"
  redirect(`/management/products?ok=priced-all&count=${count}`)
}

export async function saveWorkerSettings(formData: FormData): Promise<void> {
  const key = String(formData.get("key") ?? "")
  const intervalSeconds = Number(String(formData.get("intervalSeconds") ?? ""))
  const enabled = formData.get("enabled") === "on"

  const payload: {
    intervalSeconds: number
    enabled: boolean
    windowSeconds?: number
    retentionSeconds?: number
  } = { intervalSeconds, enabled }

  const windowRaw = formData.get("windowSeconds")
  if (windowRaw !== null && String(windowRaw) !== "") payload.windowSeconds = Number(String(windowRaw))
  const retentionRaw = formData.get("retentionSeconds")
  if (retentionRaw !== null && String(retentionRaw) !== "") payload.retentionSeconds = Number(String(retentionRaw))

  try {
    await (await serverApi()).patch(`/api/admin/workers/${encodeURIComponent(key)}`, payload)
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/management/login")
    throw error
  }

  revalidatePath("/management/workers")
  revalidatePath(`/management/workers/${key}`)
  publishLiveChange("workers")
  redirect(`/management/workers/${key}`)
}

export async function savePricingRules(formData: FormData): Promise<void> {
  const game = String(formData.get("game") ?? "mlbb")
  const raw = String(formData.get("rules") ?? "")
  let rules: unknown
  try {
    rules = JSON.parse(raw)
  } catch {
    redirect("/management/pricing-rules?error=pricing-rules")
  }

  try {
    await (await serverApi()).put(`/api/admin/pricing-rules?game=${encodeURIComponent(game)}`, rules)
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/management/login")
    redirect("/management/pricing-rules?error=pricing-rules")
  }

  revalidatePath("/management/pricing-rules")
  redirect("/management/pricing-rules?ok=pricing-rules")
}

