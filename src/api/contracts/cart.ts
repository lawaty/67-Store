export type CartLineDto = { readonly productId: string; readonly quantity: number }

export type CartDto = {
  readonly game: string | null
  readonly items: readonly CartLineDto[]
  readonly totalQuantity: number
}
