"use server"
/**
 * Handles admin treasury form posts for funding, enforces auth checks, and
 * revalidates the treasury route.
 */

import { redirect } from "next/navigation"
import { revalidatePath } from "next/cache"
import { serverApi } from "@/frontend/server"
import { ApiError } from "@/frontend/api"
import { majorToValue, parsePositiveMajorToMilli } from "@/shared/money"
import { publishLiveChange } from "@/shared/live-events"

export async function adjustProductReserveFromTreasury(productId: string, formData: FormData): Promise<void> {
  const action = String(formData.get("action") ?? "")
  const valueRaw = String(formData.get("value") ?? "").trim()
  const noteRaw = String(formData.get("note") ?? "").trim()

  if (action !== "reserve" && action !== "release") {
    redirect("/management/treasury?error=reserve-adjust")
  }

  const valueMilli = parsePositiveMajorToMilli(valueRaw)
  if (valueMilli === null) {
    redirect("/management/treasury?error=reserve-adjust")
  }

  if (noteRaw.length > 255) {
    redirect("/management/treasury?error=reserve-adjust")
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
    redirect("/management/treasury?error=reserve-adjust")
  }

  revalidatePath("/management/treasury")
  revalidatePath(`/management/products/${productId}`)
  publishLiveChange("treasury")
  publishLiveChange("products")
  redirect("/management/treasury?ok=reserve-adjust")
}

export async function recordFunding(formData: FormData): Promise<void> {
  const egpMajor = Number(String(formData.get("egpPaid") ?? ""))
  const usdtMajor = Number(String(formData.get("usdt") ?? ""))

  if (
    !Number.isFinite(egpMajor) ||
    egpMajor <= 0 ||
    !Number.isFinite(usdtMajor) ||
    usdtMajor <= 0
  ) {
    redirect("/management/treasury?error=1")
  }

  const egpPaidValue = majorToValue(egpMajor, "EGP")
  const usdtValue = Math.round(usdtMajor * 1000)

  if (!Number.isSafeInteger(egpPaidValue) || egpPaidValue <= 0 || !Number.isSafeInteger(usdtValue) || usdtValue <= 0) {
    redirect("/management/treasury?error=1")
  }

  try {
    const result = await (await serverApi()).post<{ ok: boolean }>("/api/admin/funding", {
      egpPaidValue,
      usdtValue,
    })
    if (!result.ok) redirect("/management/treasury?error=1")
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/management/login")
    if (error instanceof ApiError && error.code === "exceeds_free") redirect("/management/treasury?error=free")
    if (error instanceof ApiError) redirect("/management/treasury?error=1")
    throw error
  }

  revalidatePath("/management/treasury")
  publishLiveChange("treasury")
  redirect("/management/treasury?ok=1")
}

export async function rollbackFunding(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "")
  if (id === "") {
    redirect("/management/treasury?error=1")
  }
  try {
    await (await serverApi()).delete(`/api/admin/funding/${encodeURIComponent(id)}`)
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/management/login")
    if (error instanceof ApiError && error.code === "locked") redirect("/management/treasury?error=locked")
    if (error instanceof ApiError && error.code === "not_found") redirect("/management/treasury?error=not_found")
    if (error instanceof ApiError) redirect("/management/treasury?error=1")
    throw error
  }

  revalidatePath("/management/treasury")
  revalidatePath("/management")
  publishLiveChange("treasury")
  redirect("/management/treasury?ok=rolledback")
}
