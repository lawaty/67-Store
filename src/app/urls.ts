/**
 * Centralises route paths and payment method mapping/slug helpers for store URLs.
 */
export const METHODS = ["custom", "coins"] as const

export type UrlMethod = (typeof METHODS)[number]

export type FormMethod = "custom" | "coins"

export function slugify(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

export function methodToForm(method: UrlMethod): FormMethod {
  return method === "coins" ? "coins" : "custom"
}

export function formToMethod(method: string): UrlMethod {
  return method === "coins" ? "coins" : "custom"
}

export function isUrlMethod(value: string): value is UrlMethod {
  return (METHODS as readonly string[]).includes(value)
}

export function topupPath(productName: string, method: UrlMethod): string {
  return `/mlbb/${slugify(productName)}/${method}`
}
