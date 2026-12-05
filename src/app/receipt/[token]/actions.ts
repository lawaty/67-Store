"use server"

/**
 * Resumes payment for an awaiting checkout from its public receipt. Success
 * redirects to the provider; any failure returns to the receipt with a retry
 * error so the buyer can try again.
 */
import { redirect } from "next/navigation"
import { retryCheckoutReceiptPayment } from "@/api/receipt"

export async function retryReceiptPayment(formData: FormData): Promise<void> {
  const token = String(formData.get("token") ?? "").trim()
  const result = await retryCheckoutReceiptPayment(token)
  if (result.ok) {
    redirect(result.redirectUrl)
  }
  redirect(`/receipt/${encodeURIComponent(token)}?retry=${encodeURIComponent(result.error)}`)
}
