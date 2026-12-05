import type { ProductReserveMovement } from "@/treasury/domain/product-reserve"
import {
  allocateOrderEarnings as allocateOrderEarningsDomain,
  manualReserveAdjust as manualReserveAdjustDomain,
  defaultReserveCeilingValue,
  productReserveMovement,
  reserveBucketSnapshot as reserveBucketSnapshotDomain,
  resolveReserveCeilingValue,
} from "@/treasury/domain/product-reserve"
import {
  DuplicateProductReserveMovementError,
  type ProductReserveRepository,
} from "@/treasury/ports/product-reserve-repository"

export type ProductReserveAllocation = {
  readonly toReserveValue: number
  readonly overflowValue: number
}

export type ProductReserveSnapshot = {
  readonly productId: string
  readonly currency: string
  readonly ceilingValue: number
  readonly balanceValue: number
  readonly headroomValue: number
  readonly overflowTotalValue: number
}

export type ProductReserveLedger = {
  allocateOrderEarnings(input: {
    orderId: string
    productId: string
    currency: string
    costValue: number
    reserveShareValue: number
  }): Promise<ProductReserveAllocation | null>
  manualAdjust(input: {
    productId: string
    currency: string
    action: "reserve" | "release"
    value: number
    costValue: number
    note?: string | null
    actor?: string | null
  }): Promise<{ appliedValue: number; rejectedValue: number }>
  setCeiling(input: { productId: string; currency: string; ceilingValue: number | null }): Promise<void>
  snapshot(productId: string, costValue: number): Promise<ProductReserveSnapshot | null>
  snapshotAll(products: readonly { productId: string; costValue: number }[]): Promise<readonly ProductReserveSnapshot[]>
  listMovements(productId: string, limit: number): Promise<readonly ProductReserveMovement[]>
  listRecent(limit: number): Promise<readonly ProductReserveMovement[]>
}

function requireNonBlank(value: string): string {
  if (typeof value !== "string") {
    throw new RangeError()
  }
  const trimmed = value.trim()
  if (trimmed.length === 0) {
    throw new RangeError()
  }
  return trimmed
}

export function createProductReserveLedger(deps: {
  reserve: ProductReserveRepository
  liquidityHeadroom: () => Promise<number>
  newId: () => string
  now: () => string
}): ProductReserveLedger {
  const ensureBucket = async (input: {
    productId: string
    currency: string
    costValue?: number
  }) => {
    const productId = requireNonBlank(input.productId)
    const currency = requireNonBlank(input.currency)
    const existing = await deps.reserve.getBucket(productId)
    if (existing !== null) {
      if (existing.currency !== currency) {
        throw new RangeError("currency mismatch")
      }
      return existing
    }
    const ceilingValue =
      input.costValue !== undefined ? defaultReserveCeilingValue(input.costValue) : null
    const created = await deps.reserve.upsertBucket({ productId, currency, ceilingValue })
    return created
  }

  const snapshot = async (
    productId: string,
    costValue: number,
  ): Promise<ProductReserveSnapshot | null> => {
    const bucket = await deps.reserve.getBucket(requireNonBlank(productId))
    if (bucket === null) {
      return null
    }
    const [balanceValue, overflowTotalValue, headroom] = await Promise.all([
      deps.reserve.balance(bucket.productId),
      deps.reserve.overflowTotal(bucket.productId),
      deps.liquidityHeadroom(),
    ])
    const ceilingValue = resolveReserveCeilingValue({
      explicitCeilingValue: bucket.ceilingValue,
      costValue,
    })
    const snap = reserveBucketSnapshotDomain({ balanceValue, ceilingValue })
    return Object.freeze({
      productId: bucket.productId,
      currency: bucket.currency,
      ceilingValue: snap.ceilingValue,
      balanceValue: snap.balanceValue,
      headroomValue: snap.headroomValue,
      overflowTotalValue,
    })
  }

  const existingAllocation = async (orderId: string): Promise<ProductReserveAllocation | null> => {
    const [inMovement, releaseMovement, overflowMovement] = await Promise.all([
      deps.reserve.findMovement(orderId, "RESERVE_IN"),
      deps.reserve.findMovement(orderId, "RESERVE_RELEASE"),
      deps.reserve.findMovement(orderId, "PROFIT_OVERFLOW"),
    ])
    if (inMovement === null && releaseMovement === null && overflowMovement === null) {
      return null
    }
    const toReserveValue = inMovement
      ? inMovement.value
      : releaseMovement
        ? -releaseMovement.value
        : 0
    const overflowValue = overflowMovement ? overflowMovement.value : 0
    return Object.freeze({ toReserveValue, overflowValue })
  }

  const ledger: ProductReserveLedger = {
    allocateOrderEarnings: async (input) => {
      const orderId = requireNonBlank(input.orderId)
      const productId = requireNonBlank(input.productId)
      const currency = requireNonBlank(input.currency)

      const existing = await existingAllocation(orderId)
      if (existing !== null) return existing

      const bucket = await ensureBucket({ productId, currency })
      if (bucket.currency !== currency) {
        throw new RangeError("currency mismatch")
      }
      const [balance, headroom] = await Promise.all([
        deps.reserve.balance(productId),
        deps.liquidityHeadroom(),
      ])
      const ceilingValue = resolveReserveCeilingValue({
        explicitCeilingValue: bucket.ceilingValue,
        costValue: input.costValue,
      })
      const allocation = allocateOrderEarningsDomain({
        reserveShareValue: input.reserveShareValue,
        bucketBalanceValue: balance,
        ceilingValue,
        liquidityHeadroomValue: headroom,
      })

      try {
        if (allocation.toReserveValue > 0) {
          await deps.reserve.appendMovement(
            productReserveMovement({
              id: deps.newId(),
              productId,
              orderId,
              kind: "RESERVE_IN",
              value: allocation.toReserveValue,
              currency,
              createdAt: deps.now(),
            }),
          )
        } else if (allocation.toReserveValue < 0) {
          await deps.reserve.appendMovement(
            productReserveMovement({
              id: deps.newId(),
              productId,
              orderId,
              kind: "RESERVE_RELEASE",
              value: -allocation.toReserveValue,
              currency,
              createdAt: deps.now(),
            }),
          )
        }
        if (allocation.overflowValue > 0) {
          await deps.reserve.appendMovement(
            productReserveMovement({
              id: deps.newId(),
              productId,
              orderId,
              kind: "PROFIT_OVERFLOW",
              value: allocation.overflowValue,
              currency,
              createdAt: deps.now(),
            }),
          )
        }
      } catch (error) {
        if (error instanceof DuplicateProductReserveMovementError) {
          const stored = await existingAllocation(orderId)
          if (stored !== null) return stored
        }
        throw error
      }
      return Object.freeze({ ...allocation })
    },

    manualAdjust: async (input) => {
      const productId = requireNonBlank(input.productId)
      const currency = requireNonBlank(input.currency)
      const bucket = await ensureBucket({ productId, currency })
      if (bucket.currency !== currency) {
        throw new RangeError("currency mismatch")
      }
      const [balance, headroom] = await Promise.all([
        deps.reserve.balance(productId),
        deps.liquidityHeadroom(),
      ])
      const ceilingValue = resolveReserveCeilingValue({
        explicitCeilingValue: bucket.ceilingValue,
        costValue: input.costValue,
      })
      const result = manualReserveAdjustDomain({
        action: input.action,
        value: input.value,
        bucketBalanceValue: balance,
        ceilingValue,
        liquidityHeadroomValue: headroom,
      })
      if (result.appliedValue > 0) {
        const kind = input.action === "reserve" ? "RESERVE_IN" : "RESERVE_RELEASE"
        await deps.reserve.appendMovement(
          productReserveMovement({
            id: deps.newId(),
            productId,
            orderId: null,
            kind,
            value: result.appliedValue,
            currency,
            note: input.note ?? null,
            actor: input.actor ?? null,
            createdAt: deps.now(),
          }),
        )
      }
      return Object.freeze({ ...result })
    },

    setCeiling: async (input) => {
      const productId = requireNonBlank(input.productId)
      const currency = requireNonBlank(input.currency)
      const existing = await deps.reserve.getBucket(productId)
      if (existing === null) {
        await deps.reserve.upsertBucket({
          productId,
          currency,
          ceilingValue: input.ceilingValue,
        })
        return
      }
      if (existing.currency !== currency) {
        throw new RangeError("currency mismatch")
      }
      await deps.reserve.setCeiling(productId, input.ceilingValue)
    },

    snapshot,
    snapshotAll: async (products) => {
      const snaps = await Promise.all(products.map((p) => snapshot(p.productId, p.costValue)))
      return Object.freeze(snaps.filter((s): s is ProductReserveSnapshot => s !== null))
    },
    listMovements: (productId, limit) => deps.reserve.listMovements(requireNonBlank(productId), limit),
    listRecent: (limit) => deps.reserve.listRecent(limit),
  }

  return Object.freeze(ledger)
}
