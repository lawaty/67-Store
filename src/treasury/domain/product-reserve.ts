export const DEFAULT_RESERVE_CEILING_MULTIPLIER = 2

export type ProductReserveMovementKind = "RESERVE_IN" | "RESERVE_RELEASE" | "PROFIT_OVERFLOW"

export type ProductReserveMovement = {
  readonly id: string
  readonly productId: string
  readonly orderId: string | null
  readonly kind: ProductReserveMovementKind
  readonly value: number
  readonly currency: string
  readonly note: string | null
  readonly actor: string | null
  readonly createdAt: string
}

export type ProductReserveMovementInput = {
  id: string
  productId: string
  orderId?: string | null
  kind: ProductReserveMovementKind
  value: number
  currency: string
  note?: string | null
  actor?: string | null
  createdAt: string
}

function requireNonBlankString(value: string): string {
  if (typeof value !== "string") {
    throw new RangeError()
  }
  const trimmed = value.trim()
  if (trimmed.length === 0) {
    throw new RangeError()
  }
  return trimmed
}

function optionalNonBlankString(value: string | null | undefined): string | null {
  if (value === null || value === undefined) {
    return null
  }
  return requireNonBlankString(value)
}

function assertSafeInt(value: number): void {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError()
  }
}

function assertNonNegativeSafeInt(value: number): void {
  assertSafeInt(value)
  if (value < 0) {
    throw new RangeError()
  }
}

function isProductReserveMovementKind(value: string): value is ProductReserveMovementKind {
  return value === "RESERVE_IN" || value === "RESERVE_RELEASE" || value === "PROFIT_OVERFLOW"
}

export function productReserveMovement(input: ProductReserveMovementInput): ProductReserveMovement {
  const id = requireNonBlankString(input.id)
  const productId = requireNonBlankString(input.productId)
  const currency = requireNonBlankString(input.currency)
  const createdAt = requireNonBlankString(input.createdAt)

  if (!isProductReserveMovementKind(input.kind)) {
    throw new RangeError()
  }
  const kind = input.kind

  assertSafeInt(input.value)
  if (input.value <= 0) {
    throw new RangeError()
  }

  const orderId = optionalNonBlankString(input.orderId)
  if (kind === "PROFIT_OVERFLOW" && orderId === null) {
    throw new RangeError()
  }

  const note = optionalNonBlankString(input.note)
  const actor = optionalNonBlankString(input.actor)

  return Object.freeze({
    id,
    productId,
    orderId,
    kind,
    value: input.value,
    currency,
    note,
    actor,
    createdAt,
  })
}

export function defaultReserveCeilingValue(costValue: number): number {
  assertNonNegativeSafeInt(costValue)
  const ceiling = costValue * DEFAULT_RESERVE_CEILING_MULTIPLIER
  if (!Number.isSafeInteger(ceiling)) {
    throw new RangeError()
  }
  return ceiling
}

export function resolveReserveCeilingValue(input: {
  explicitCeilingValue: number | null
  costValue: number
}): number {
  if (input.explicitCeilingValue !== null) {
    assertNonNegativeSafeInt(input.explicitCeilingValue)
    return input.explicitCeilingValue
  }
  return defaultReserveCeilingValue(input.costValue)
}

export function reserveBucketBalanceValue(movements: readonly ProductReserveMovement[]): number {
  let balance = 0
  for (const movement of movements) {
    if (movement.kind === "RESERVE_IN") {
      balance += movement.value
    } else if (movement.kind === "RESERVE_RELEASE") {
      balance -= movement.value
    }
  }
  if (balance < 0) {
    throw new RangeError()
  }
  return balance
}

export function reserveOverflowTotalValue(movements: readonly ProductReserveMovement[]): number {
  let total = 0
  for (const movement of movements) {
    if (movement.kind === "PROFIT_OVERFLOW") {
      total += movement.value
    }
  }
  return total
}

export function allocateOrderEarnings(input: {
  reserveShareValue: number
  bucketBalanceValue: number
  ceilingValue: number
  liquidityHeadroomValue: number
}): { toReserveValue: number; overflowValue: number } {
  const { reserveShareValue, bucketBalanceValue, ceilingValue, liquidityHeadroomValue } = input
  for (const value of [reserveShareValue, bucketBalanceValue, ceilingValue, liquidityHeadroomValue]) {
    assertSafeInt(value)
  }
  assertNonNegativeSafeInt(bucketBalanceValue)
  assertNonNegativeSafeInt(ceilingValue)
  const headroom = Math.max(0, liquidityHeadroomValue)

  if (reserveShareValue >= 0) {
    const room = Math.max(0, ceilingValue - bucketBalanceValue)
    const toReserveValue = Math.min(reserveShareValue, room, headroom)
    const overflowValue = reserveShareValue - toReserveValue
    return { toReserveValue, overflowValue }
  }

  const releaseValue = Math.min(-reserveShareValue, bucketBalanceValue)
  const toReserveValue = releaseValue === 0 ? 0 : -releaseValue
  return { toReserveValue, overflowValue: 0 }
}

export function manualReserveAdjust(input: {
  action: "reserve" | "release"
  value: number
  bucketBalanceValue: number
  ceilingValue: number
  liquidityHeadroomValue: number
}): { appliedValue: number; rejectedValue: number } {
  const { action, value, bucketBalanceValue, ceilingValue, liquidityHeadroomValue } = input
  if (action !== "reserve" && action !== "release") {
    throw new RangeError()
  }
  assertSafeInt(value)
  if (value <= 0) {
    throw new RangeError()
  }
  assertNonNegativeSafeInt(bucketBalanceValue)
  assertNonNegativeSafeInt(ceilingValue)
  assertSafeInt(liquidityHeadroomValue)
  const headroom = Math.max(0, liquidityHeadroomValue)

  if (action === "reserve") {
    const room = Math.min(Math.max(0, ceilingValue - bucketBalanceValue), headroom)
    const appliedValue = Math.min(value, room)
    const rejectedValue = value - appliedValue
    return { appliedValue, rejectedValue }
  }

  const appliedValue = Math.min(value, bucketBalanceValue)
  const rejectedValue = value - appliedValue
  return { appliedValue, rejectedValue }
}

export function reserveBucketSnapshot(input: {
  balanceValue: number
  ceilingValue: number
}): { balanceValue: number; ceilingValue: number; headroomValue: number } {
  const { balanceValue, ceilingValue } = input
  assertNonNegativeSafeInt(balanceValue)
  assertNonNegativeSafeInt(ceilingValue)
  return {
    balanceValue,
    ceilingValue,
    headroomValue: Math.max(0, ceilingValue - balanceValue),
  }
}
