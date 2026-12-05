/**
 * Reads a public checkout receipt by its token and resumes payment for an
 * awaiting checkout through the existing checkout payment path.
 */
import type { Container } from "@/container"
import type { PaymentProviderName } from "@/payments"
import type {
  CheckoutReceiptDto,
  CheckoutReceiptOrderDto,
  ReceiptPaymentResultDto,
} from "./contracts"

/**
 * Checkout receipts do not carry the payment method, so the currency decides
 * the provider. EGP is card/wallet; every other checkout currency is crypto.
 */
function providerForCurrency(currency: string): PaymentProviderName {
  return currency === "EGP" ? "PAYMOB" : "CRYPTO"
}

export async function readCheckoutReceipt(
  c: Container,
  token: string,
): Promise<CheckoutReceiptDto | null> {
  const checkout = await c.checkouts.findByToken(token)
  if (checkout === null) {
    return null
  }

  const { findByCheckoutId } = c.orders
  if (findByCheckoutId === undefined) {
    throw new Error("order repository cannot list orders by checkout")
  }
  const orders = await findByCheckoutId.call(c.orders, checkout.id)
  let promoCodeById = new Map<string, string>()
  if (orders.some((order) => (order.promoCodeId ?? null) !== null)) {
    const promos = await c.promos.listAll()
    promoCodeById = new Map(promos.map((promo) => [promo.id, promo.code]))
  }

  return {
    token: checkout.token,
    game: checkout.game,
    status: checkout.status,
    total: { value: checkout.totalValue, currency: checkout.currency },
    orders: orders.map((order): CheckoutReceiptOrderDto => {
      const discountValue = order.discountValue ?? 0
      const promoCodeId = order.promoCodeId ?? null
      return {
        status: order.status,
        productName: order.product.name,
        player: { userId: order.player.userId, serverId: order.player.serverId },
        price: { value: order.price.value, currency: order.price.currency },
        discount:
          discountValue > 0
            ? { value: discountValue, currency: order.price.currency }
            : null,
        promoCode: promoCodeId === null ? null : (promoCodeById.get(promoCodeId) ?? null),
      }
    }),
  }
}

export async function startCheckoutReceiptPayment(
  c: Container,
  token: string,
): Promise<ReceiptPaymentResultDto> {
  const checkout = await c.checkouts.findByToken(token)
  if (checkout === null) {
    return { ok: false, error: "not_found" }
  }
  if (checkout.status !== "AWAITING_PAYMENT") {
    return { ok: false, error: "already_paid" }
  }

  try {
    const started = await c.startCheckoutPayment({
      checkout,
      provider: providerForCurrency(checkout.currency),
      returnUrl: `/receipt/${encodeURIComponent(checkout.token)}`,
    })
    if (started.ok) {
      return { ok: true, redirectUrl: started.redirectUrl }
    }
    return { ok: false, error: started.error }
  } catch {
    return { ok: false, error: "provider_failed" }
  }
}

export async function loadCheckoutReceipt(token: string): Promise<CheckoutReceiptDto | null> {
  const { getContainer } = await import("./container")
  return readCheckoutReceipt(getContainer(), token)
}

export async function retryCheckoutReceiptPayment(
  token: string,
): Promise<ReceiptPaymentResultDto> {
  const { getContainer } = await import("./container")
  return startCheckoutReceiptPayment(getContainer(), token)
}
