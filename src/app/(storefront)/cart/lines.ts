import type { CartDto, MoneyDto, StorefrontMethodDto as StorefrontMethod, StorefrontProductDto } from "@/api/contracts"
import { topupPath } from "@/app/urls"

export type CartLineView = {
  productId: string
  name: string
  quantity: number
  unitPrice: MoneyDto | null
  lineTotal: MoneyDto | null
  buyable: boolean
  unavailableReason: string | null
  href: string | null
}

export function cartLineViews(
  cart: CartDto,
  products: readonly StorefrontProductDto[],
  method: StorefrontMethod,
): CartLineView[] {
  const byId = new Map(products.map((product) => [product.id, product]))
  return cart.items.map((item) => {
    const product = byId.get(item.productId)
    if (!product) {
      return {
        productId: item.productId,
        name: item.productId,
        quantity: item.quantity,
        unitPrice: null,
        lineTotal: null,
        buyable: false,
        unavailableReason: "inactive",
        href: null,
      }
    }

    const unitPrice = product.price
    return {
      productId: item.productId,
      name: product.name,
      quantity: item.quantity,
      unitPrice,
      lineTotal: { value: unitPrice.value * item.quantity, currency: unitPrice.currency },
      buyable: product.buyable,
      unavailableReason: product.unavailableReason,
      href: topupPath(product.name, method),
    }
  })
}

export function cartTotal(lines: readonly CartLineView[]): MoneyDto | null {
  let total: MoneyDto | null = null
  for (const line of lines) {
    if (!line.lineTotal) continue
    if (!total) {
      total = { value: line.lineTotal.value, currency: line.lineTotal.currency }
      continue
    }
    if (total.currency !== line.lineTotal.currency) return null
    total = { value: total.value + line.lineTotal.value, currency: total.currency }
  }
  return total
}
