/**
 * Copy for the public checkout receipt, exported as matching `ar` and `en`
 * records with the same key set.
 */
export const ar = {
  "receipt.title": "إيصال الشراء",
  "receipt.keepNote": "احتفظ بالصفحة دي. دي الرابط الوحيد لإيصال الشراء.",
  "receipt.summary": "ملخص الإيصال",
  "receipt.status": "الحالة",
  "receipt.statusAwaiting": "مستني الدفع",
  "receipt.statusPaid": "تم الدفع",
  "receipt.game": "اللعبة",
  "receipt.reference": "مرجع الإيصال",
  "receipt.total": "الإجمالي",
  "receipt.orders": "الطلبات",
  "receipt.orderProduct": "المنتج",
  "receipt.orderPlayer": "اللاعب",
  "receipt.orderPrice": "السعر النهائي",
  "receipt.discount": "الخصم",
  "receipt.retryPayment": "إعادة محاولة الدفع",
  "receipt.retryFailed": "تعذر بدء الدفع. حاول مرة أخرى.",
  "receipt.noOrders": "مفيش طلبات على الإيصال ده.",
} as const

export const en: Record<keyof typeof ar, string> = {
  "receipt.title": "Checkout receipt",
  "receipt.keepNote": "Keep this page. It is the only link to this checkout receipt.",
  "receipt.summary": "Receipt summary",
  "receipt.status": "Status",
  "receipt.statusAwaiting": "Awaiting payment",
  "receipt.statusPaid": "Paid",
  "receipt.game": "Game",
  "receipt.reference": "Receipt reference",
  "receipt.total": "Total",
  "receipt.orders": "Orders",
  "receipt.orderProduct": "Product",
  "receipt.orderPlayer": "Player",
  "receipt.orderPrice": "Final price",
  "receipt.discount": "Discount",
  "receipt.retryPayment": "Retry payment",
  "receipt.retryFailed": "Payment could not be started. Please try again.",
  "receipt.noOrders": "No orders on this receipt.",
}
