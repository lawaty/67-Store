"use server"
/**
 * Handles admin manual-order form posts and guided order actions, with redirects and status feedback.
 */

import { redirect } from "next/navigation"
import { revalidatePath } from "next/cache"
import { serverApi } from "@/frontend/server"
import { ApiError } from "@/frontend/api"
import { publishLiveChange } from "@/shared/live-events"

export async function createManualOrder(formData: FormData): Promise<void> {
  const clientId = String(formData.get("clientId") ?? "").trim()
  const productId = String(formData.get("productId") ?? "").trim()
  const userId = String(formData.get("userId") ?? "").trim()
  const serverId = String(formData.get("serverId") ?? "").trim()
  const playerName = String(formData.get("playerName") ?? "").trim()

  if (!clientId || !productId || !userId || !serverId) {
    redirect("/management/orders?error=manual")
  }

  try {
    const result = await (await serverApi()).post<{ ok: boolean; error?: string }>(
      "/api/admin/orders/manual",
      {
        clientId,
        productId,
        userId,
        serverId,
        playerName: playerName || undefined,
      },
    )
    if (!result.ok) redirect("/management/orders?error=manual")
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/management/login")
    if (error instanceof ApiError) redirect("/management/orders?error=manual")
    throw error
  }

  revalidatePath("/management/orders")
  publishLiveChange("orders")
  publishLiveChange("treasury")
  redirect("/management/orders?ok=manual")
}

const ALLOWED_ACTIONS = new Set(["confirm-payment", "expire", "fulfil", "sync", "refund"])

export async function applyOrderAction(formData: FormData): Promise<void> {
  const orderId = String(formData.get("orderId") ?? "").trim()
  const action = String(formData.get("action") ?? "").trim()

  if (!orderId || !ALLOWED_ACTIONS.has(action)) {
    redirect("/management/orders?error=action")
  }

  try {
    const result = await (await serverApi()).post<{ ok: boolean; error?: string }>(
      `/api/admin/orders/${encodeURIComponent(orderId)}/action`,
      { action },
    )
    if (!result.ok) redirect("/management/orders?error=action")
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/management/login")
    if (error instanceof ApiError) redirect("/management/orders?error=action")
    throw error
  }

  revalidatePath("/management/orders")
  publishLiveChange("orders")
  publishLiveChange("treasury")
  redirect("/management/orders?ok=action")
}
