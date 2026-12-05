/**
 * Copy for management screens, exported as matching `ar` and `en` records with the same key set.
 */
export const ar = {
  "management.orders.checkoutGroup": "مجموعة طلب",
  "management.orders.checkoutTotal": "المجموع",
  "management.orders.checkoutStatus": "الحالة",
  "management.orders.ungrouped": "طلبات منفردة",
} as const
export const en: Record<keyof typeof ar, string> = {
  "management.orders.checkoutGroup": "Checkout group",
  "management.orders.checkoutTotal": "Total",
  "management.orders.checkoutStatus": "Status",
  "management.orders.ungrouped": "Ungrouped orders",
}
