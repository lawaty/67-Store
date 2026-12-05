"use client"

/**
 * Per-level sell-price editor: shows COGS as always read-only and reserve and
 * profit as locked read-only rows by default, with at most one open editor at a
 * time (unlocking one collapses the other) revealing that row's numeric input
 * and slider. The sell price is centred at the bottom; recommended values are
 * reachable from the reset-button title and the bar's ghost markers.
 */
import { useCallback, useEffect, useRef, useState, useTransition } from "react"
import { currencySymbol, formatPercent, formatMinor } from "@/frontend/format"
import type { MoneyDto } from "@/api/contracts"
import { VIZ_TONE } from "@/frontend/viz/types"
import { percentFromAmount, recommendedSellPrice } from "@/shared/sell-price"
import { FormModal } from "@/app/form-modal"
import { Icon } from "@/app/icons"

const MILLI_PER_CENT = 10
// Must match --range-thumb in globals.css `.range`.
const RANGE_THUMB_PX = 16

export type MatrixSplit = {
  readonly costValue: number
  readonly reserveValue: number
  readonly profitValue: number
  readonly priceValue: number
  readonly reservePercent: number
  readonly profitPercent: number
}

export type SellPriceLimits = {
  readonly guardMin: number
  readonly guardMax: number
  readonly markupMax: number
}

export type SellPriceMatrixLevel = {
  readonly levelKey: string
  readonly title: string
  readonly coins: number
  readonly recommendedPercent: number
  readonly recommended: MatrixSplit
  readonly confirmed: MatrixSplit | null
  readonly limits: SellPriceLimits
  readonly serverEgp: MoneyDto
}

export type SellPriceMatrixPayload = {
  readonly levelKey: string
  readonly costValue: number
  readonly reserveValue: number
  readonly profitValue: number
  readonly priceValue: number
}

export type SellPriceMatrixProps = {
  readonly levels: readonly SellPriceMatrixLevel[]
  readonly currency: string
  readonly costEgp: MoneyDto
  readonly previewEndpoint?: string
  readonly onSubmit: (payload: SellPriceMatrixPayload) => Promise<void> | void
}

function toCent(value: number): number {
  const rounded = Math.round(value / MILLI_PER_CENT) * MILLI_PER_CENT
  return rounded === 0 ? 0 : rounded
}

function clampToCent(value: number, min: number, max: number): number {
  return toCent(Math.min(max, Math.max(min, value)))
}

function markerOffset(fraction: number): { left: string; marginLeft: string } {
  const percent = Math.round(fraction * 100 * 100) / 100
  const shift = Math.round((0.5 - fraction) * RANGE_THUMB_PX * 100) / 100
  return { left: `${percent}%`, marginLeft: `${shift}px` }
}

function formatAmount(value: number, currency: string): string {
  return formatMinor(value, currency)
}

function DiffRow({
  label,
  confirmedValue,
  draftValue,
  currency,
  testId,
}: {
  readonly label: string
  readonly confirmedValue: number | null
  readonly draftValue: number
  readonly currency: string
  readonly testId: string
}) {
  return (
    <div className="flex items-center justify-between gap-3 px-3 py-2">
      <dt className="text-muted">{label}</dt>
      <dd className="flex items-center gap-2">
        {confirmedValue == null ? (
          <span className="text-muted">«غير محدد»</span>
        ) : (
          <span className="num" dir="ltr">{formatAmount(confirmedValue, currency)}</span>
        )}
        <span aria-hidden="true" className="text-muted">←</span>
        <span className="num font-bold text-ink" dir="ltr" data-testid={testId}>
          {formatAmount(draftValue, currency)}
        </span>
      </dd>
    </div>
  )
}

function NumberField({
  id,
  label,
  tone,
  value,
  min,
  max,
  recommendedValue,
  currency,
  ratePercent,
  testId,
  onChange,
  onReset,
  onCollapse,
}: {
  readonly id: string
  readonly label: string
  readonly tone: string
  readonly value: number
  readonly min: number
  readonly max: number
  readonly recommendedValue: number
  readonly currency: string
  readonly ratePercent: number
  readonly testId: string
  readonly onChange: (next: number) => void
  readonly onReset: () => void
  readonly onCollapse: () => void
}) {
  const span = max - min
  const fraction = span > 0 ? Math.min(1, Math.max(0, (recommendedValue - min) / span)) : 0
  const marker = markerOffset(fraction)
  const recommendedLabel = `${formatAmount(recommendedValue, currency)} ${currencySymbol(currency)}`
  return (
    <div className="min-w-0 flex-1">
      <div className="flex items-center justify-between gap-2 text-xs">
        <label htmlFor={id} className={`font-semibold ${tone}`}>
          {label} <span className="text-[10px] font-normal text-muted">{currencySymbol(currency)}</span>
        </label>
        <div className="flex items-center gap-2" dir="ltr">
          <span className={`num ${tone}`} data-testid={`${testId}-rate`}>
            {formatPercent(ratePercent)}
          </span>
          <button
            type="button"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-line text-muted transition hover:bg-raised"
            aria-label={`إعادة ${label} إلى المسودة`}
            title={`إعادة إلى المسودة (${recommendedLabel})`}
            data-testid={`${testId}-reset`}
            onClick={onReset}
          >
            <Icon name="refresh" size={12} />
          </button>
          <button
            type="button"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-line text-muted transition hover:bg-raised"
            aria-label={`إغلاق ${label}`}
            title={`إغلاق ${label}`}
            aria-expanded={true}
            data-testid={`${testId}-lock`}
            onClick={onCollapse}
          >
            <Icon name="close" size={12} />
          </button>
        </div>
      </div>
      <input
        type="number"
        className={`input mt-1 w-full ${tone}`}
        dir="ltr"
        step="0.01"
        min={min / 1000}
        max={max / 1000}
        value={(value / 1000).toFixed(2)}
        aria-label={`${label} (قيمة)`}
        data-testid={`${testId}-input`}
        onChange={(e) => {
          const parsed = Number(e.target.value)
          if (Number.isFinite(parsed)) {
            onChange(clampToCent(parsed * 1000, min, max))
          }
        }}
      />
      <div className="relative mt-1">
        <input
          id={id}
          type="range"
          className="range"
          min={min}
          max={max}
          step={MILLI_PER_CENT}
          value={value}
          aria-label={label}
          data-testid={`${testId}-slider`}
          onChange={(e) => onChange(Number(e.target.value))}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 z-10 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-muted/70 bg-muted/25"
          style={{ left: marker.left, marginLeft: marker.marginLeft }}
          title={`المسودة: ${recommendedLabel}`}
          data-testid={`${testId}-recommended-marker`}
        />
      </div>
    </div>
  )
}

function LockedValue({
  label,
  tone,
  value,
  currency,
  egpValue,
  ratePercent,
  testId,
  onEdit,
}: {
  readonly label: string
  readonly tone: string
  readonly value: number
  readonly currency: string
  readonly egpValue: number | null
  readonly ratePercent: number
  readonly testId: string
  readonly onEdit: () => void
}) {
  return (
    <div className="flex items-center justify-between gap-2 text-xs">
      <span className={`font-semibold ${tone}`}>{label}</span>
      <span className="flex items-baseline gap-2" dir="ltr">
        <span className={`num font-bold ${tone}`} data-testid={`${testId}-value`}>
          {formatAmount(value, currency)} {currencySymbol(currency)}
        </span>
        {egpValue !== null ? (
          <span className={`num ${tone}`} data-testid={`${testId}-egp`}>
            {formatAmount(egpValue, "EGP")} {currencySymbol("EGP")}
          </span>
        ) : null}
        <span className={`num ${tone}`} data-testid={`${testId}-rate`}>
          {formatPercent(ratePercent)}
        </span>
        <button
          type="button"
          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-line text-muted transition hover:bg-raised"
          aria-label={`تحرير ${label}`}
          title={`تحرير ${label}`}
          aria-expanded={false}
          data-testid={`${testId}-unlock`}
          onClick={onEdit}
        >
          <Icon name="lock" size={12} />
        </button>
      </span>
    </div>
  )
}

function MatrixRow({
  level,
  currency,
  costEgpValue,
  previewEgp,
  onDraftPrice,
  onSubmit,
}: {
  readonly level: SellPriceMatrixLevel
  readonly currency: string
  readonly costEgpValue: number
  readonly previewEgp: MoneyDto | null | undefined
  readonly onDraftPrice: (levelKey: string, priceValue: number | null) => void
  readonly onSubmit: SellPriceMatrixProps["onSubmit"]
}) {
  const levelKey = level.levelKey
  const recommended = level.recommended
  const confirmed = level.confirmed
  const costValue = recommended.costValue
  const limits = level.limits
  const initialPrice = (level.confirmed ?? level.recommended).priceValue

  const [editing, setEditing] = useState<null | "reserve" | "profit">(null)
  const [draft, setDraft] = useState(() => {
    const source = level.confirmed ?? level.recommended
    return {
      reserveValue: clampToCent(source.reserveValue, limits.guardMin, limits.guardMax),
      profitValue: clampToCent(source.profitValue, 0, limits.markupMax),
    }
  })
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const reserveValue = draft.reserveValue
  const profitValue = draft.profitValue
  const priceValue = recommendedSellPrice(costValue, reserveValue, profitValue)
  const source = confirmed ?? recommended
  const sourceReserveRate = reserveValue === source.reserveValue ? source.reservePercent : Number.NaN
  const sourceProfitRate = profitValue === source.profitValue ? source.profitPercent : Number.NaN
  const reserveRate = Number.isFinite(sourceReserveRate) ? sourceReserveRate : percentFromAmount(reserveValue, costValue)
  const profitRate = Number.isFinite(sourceProfitRate) ? sourceProfitRate : percentFromAmount(profitValue, costValue)

  useEffect(() => {
    onDraftPrice(levelKey, priceValue === initialPrice ? null : priceValue)
  }, [levelKey, priceValue, initialPrice, onDraftPrice])

  const scale = Math.max(priceValue, recommended.priceValue, costValue, 1)
  const pct = (value: number): number => Math.min(100, Math.max(0, (value / scale) * 100))
  const costPct = pct(costValue)
  const reserveBoundary = costValue + reserveValue
  const reservePct = pct(Math.abs(reserveValue))
  const markupPct = pct(priceValue - reserveBoundary)
  const ghostReserveLeft = pct(costValue + recommended.reserveValue)
  const ghostTotalLeft = pct(recommended.priceValue)

  const draftEqualsConfirmed =
    confirmed != null &&
    confirmed.costValue === costValue &&
    confirmed.reserveValue === reserveValue &&
    confirmed.profitValue === profitValue &&
    confirmed.priceValue === priceValue

  function updateReserve(next: number) {
    setError(null)
    setDraft((prev) => ({
      ...prev,
      reserveValue: clampToCent(next, Math.max(limits.guardMin, -costValue), limits.guardMax),
    }))
  }

  function updateProfit(next: number) {
    setError(null)
    setDraft((prev) => ({ ...prev, profitValue: clampToCent(next, 0, limits.markupMax) }))
  }

  function submit(close: () => void) {
    setError(null)
    startTransition(async () => {
      try {
        await onSubmit({
          levelKey,
          costValue,
          reserveValue,
          profitValue,
          priceValue,
        })
        close()
      } catch (err) {
        setError(err instanceof Error && err.message ? err.message : "تعذّر حفظ سعر البيع.")
      }
    })
  }

  return (
    <li className="rounded-2xl border border-line bg-surface p-4 shadow-e1" data-testid={`sell-matrix-row-${levelKey}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-ink">{level.title}</h3>
          <p className="mt-0.5 text-xs text-muted">
            <span className="num" dir="ltr">{level.coins}</span> عملة
          </p>
        </div>
      </div>

      <div className="viz-bar relative mt-3" data-testid={`sell-matrix-track-${levelKey}`}>
        <span
          className="viz-segment absolute inset-y-0 left-0"
          data-testid={`sell-matrix-cost-${levelKey}`}
          style={{ width: `${costPct}%`, backgroundColor: VIZ_TONE.danger }}
          title={`التكلفة: ${formatAmount(costValue, currency)}`}
        />
        {reserveValue >= 0 ? (
          <span
            className="viz-segment absolute inset-y-0"
            data-testid={`sell-matrix-reserve-${levelKey}`}
            style={{
              left: `${costPct}%`,
              width: `${reservePct}%`,
              backgroundColor: VIZ_TONE.sky,
            }}
            title={`الاحتياطي: ${formatAmount(reserveValue, currency)}`}
          />
        ) : (
          <span
            className="viz-segment absolute inset-y-0"
            data-testid={`sell-matrix-reserve-${levelKey}`}
            data-negative="true"
            style={{
              left: `${pct(reserveBoundary)}%`,
              width: `${reservePct}%`,
              backgroundColor: VIZ_TONE.sky,
              opacity: 0.55,
            }}
            title={`الاحتياطي: ${formatAmount(reserveValue, currency)}`}
          />
        )}
        <span
          className="viz-segment absolute inset-y-0"
          data-testid={`sell-matrix-profit-${levelKey}`}
          style={{
            left: `${pct(reserveBoundary)}%`,
            width: `${markupPct}%`,
            backgroundColor: VIZ_TONE.jade,
          }}
          title={`الهامش: ${formatAmount(profitValue, currency)}`}
        />
        <span
          aria-hidden="true"
          data-testid={`sell-matrix-ghost-reserve-${levelKey}`}
          className="pointer-events-none absolute inset-y-0 w-0 border-l-2 border-dashed border-ink/60"
          style={{ left: `${ghostReserveLeft}%` }}
          title={`الاحتياطي (المسودة): ${formatAmount(recommended.reserveValue, currency)}`}
        />
        <span
          aria-hidden="true"
          data-testid={`sell-matrix-ghost-total-${levelKey}`}
          className="pointer-events-none absolute inset-y-0 w-0 border-l-2 border-dashed border-ember/70"
          style={{ left: `${ghostTotalLeft}%` }}
          title={`السعر (المسودة): ${formatAmount(recommended.priceValue, currency)}`}
        />
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-danger">التكلفة</span>
        <span className="flex items-baseline gap-2" dir="ltr">
          <span className="num font-bold text-danger" data-testid={`sell-matrix-cost-value-${levelKey}`}>
            {formatAmount(costValue, currency)} {currencySymbol(currency)}
          </span>
          <span className="num text-danger" data-testid={`sell-matrix-cost-egp-${levelKey}`}>
            {formatAmount(costEgpValue, "EGP")} {currencySymbol("EGP")}
          </span>
        </span>
      </div>

      <div className="mt-2 flex flex-col gap-2">
        {editing === "reserve" ? (
          <NumberField
            id={`guard-${levelKey}`}
            label="الاحتياطي"
            tone="text-sky-strong dark:text-sky"
            value={reserveValue}
            min={Math.max(limits.guardMin, -costValue)}
            max={Math.max(limits.guardMax, 0)}
            recommendedValue={recommended.reserveValue}
            currency={currency}
            ratePercent={reserveRate}
            testId={`sell-matrix-reserve-${levelKey}`}
            onChange={updateReserve}
            onReset={() => updateReserve(recommended.reserveValue)}
            onCollapse={() => setEditing(null)}
          />
        ) : (
          <LockedValue
            label="الاحتياطي"
            tone="text-sky-strong dark:text-sky"
            value={reserveValue}
            currency={currency}
            egpValue={null}
            ratePercent={reserveRate}
            testId={`sell-matrix-reserve-${levelKey}`}
            onEdit={() => setEditing("reserve")}
          />
        )}
        {editing === "profit" ? (
          <NumberField
            id={`markup-${levelKey}`}
            label="الهامش"
            tone="text-jade"
            value={profitValue}
            min={0}
            max={Math.max(limits.markupMax, 0)}
            recommendedValue={recommended.profitValue}
            currency={currency}
            ratePercent={profitRate}
            testId={`sell-matrix-markup-${levelKey}`}
            onChange={updateProfit}
            onReset={() => updateProfit(recommended.profitValue)}
            onCollapse={() => setEditing(null)}
          />
        ) : (
          <LockedValue
            label="الهامش"
            tone="text-jade"
            value={profitValue}
            currency={currency}
            egpValue={null}
            ratePercent={profitRate}
            testId={`sell-matrix-markup-${levelKey}`}
            onEdit={() => setEditing("profit")}
          />
        )}
      </div>

      <div className="mt-4 flex flex-col items-center gap-1 border-t border-line pt-3">
        <p className="card-amount" data-testid={`sell-matrix-price-${levelKey}`}>
          <span className="num" dir="ltr">{formatAmount(priceValue, currency)}</span>
          <span className="ms-1 align-middle text-sm font-bold text-muted">{currencySymbol(currency)}</span>
        </p>
        <p className="num text-xs text-muted" dir="ltr" data-testid={`sell-matrix-price-egp-${levelKey}`}>
          {(() => {
            if (priceValue === initialPrice) {
              return `${formatAmount(level.serverEgp.value, level.serverEgp.currency)} ${currencySymbol(level.serverEgp.currency)}`
            }
            if (previewEgp != null) {
              return `${formatAmount(previewEgp.value, previewEgp.currency)} ${currencySymbol(previewEgp.currency)}`
            }
            return "—"
          })()}
        </p>
        <div className="mt-2 flex justify-center">
        {draftEqualsConfirmed ? (
          <button type="button" className="btn btn-primary" disabled data-testid={`sell-matrix-confirm-${levelKey}`}>
            تأكيد
          </button>
        ) : (
          <FormModal
            triggerLabel="تأكيد"
            title={`تأكيد سعر البيع — ${level.title}`}
            size="sm"
            triggerClassName="btn btn-primary"
          >
            {(close) => (
              <form
                className="mt-3 space-y-3"
                onSubmit={(e) => {
                  e.preventDefault()
                  submit(close)
                }}
              >
                <dl className="divide-y divide-line rounded-xl border border-line text-sm">
                  <DiffRow
                    label="التكلفة (ثابتة)"
                    confirmedValue={confirmed?.costValue ?? null}
                    draftValue={costValue}
                    currency={currency}
                    testId={`sell-matrix-diff-cost-${levelKey}`}
                  />
                  <DiffRow
                    label="الاحتياطي"
                    confirmedValue={confirmed?.reserveValue ?? null}
                    draftValue={reserveValue}
                    currency={currency}
                    testId={`sell-matrix-diff-reserve-${levelKey}`}
                  />
                  <DiffRow
                    label="الهامش"
                    confirmedValue={confirmed?.profitValue ?? null}
                    draftValue={profitValue}
                    currency={currency}
                    testId={`sell-matrix-diff-profit-${levelKey}`}
                  />
                  <DiffRow
                    label="السعر"
                    confirmedValue={confirmed?.priceValue ?? null}
                    draftValue={priceValue}
                    currency={currency}
                    testId={`sell-matrix-diff-price-${levelKey}`}
                  />
                </dl>
                {error ? <p className="alert" role="alert">{error}</p> : null}
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={isPending}
                    data-testid={`sell-matrix-modal-submit-${levelKey}`}
                  >
                    {isPending ? "جارٍ الحفظ..." : "تأكيد السعر"}
                  </button>
                </div>
              </form>
            )}
          </FormModal>
        )}
        </div>
      </div>
    </li>
  )
}

function isMoneyDto(value: unknown): value is MoneyDto {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false
  const record = value as Record<string, unknown>
  return typeof record.value === "number" && Number.isFinite(record.value) && typeof record.currency === "string"
}

export default function SellPriceMatrix({ levels, currency, costEgp, previewEndpoint, onSubmit }: SellPriceMatrixProps) {
  const [draftPrices, setDraftPrices] = useState<Record<string, number>>({})
  const [previewEgp, setPreviewEgp] = useState<Record<string, MoneyDto | null>>({})
  const draftPricesRef = useRef(draftPrices)
  draftPricesRef.current = draftPrices

  const onDraftPrice = useCallback((levelKey: string, priceValue: number | null) => {
    let priceChanged = false
    setDraftPrices((prev) => {
      const current = prev[levelKey]
      if (priceValue === null) {
        if (current !== undefined) {
          priceChanged = true
          const next = { ...prev }
          delete next[levelKey]
          return next
        }
        return prev
      }
      if (current === priceValue) return prev
      priceChanged = true
      return { ...prev, [levelKey]: priceValue }
    })
    setPreviewEgp((prev) => {
      if (!(levelKey in prev)) return prev
      if (priceChanged || priceValue === null) {
        const next = { ...prev }
        delete next[levelKey]
        return next
      }
      return prev
    })
  }, [])

  useEffect(() => {
    if (!previewEndpoint) return
    const entries = levels.map((level) => [level.levelKey, draftPrices[level.levelKey]] as const)
      .filter((entry): entry is readonly [string, number] => typeof entry[1] === "number")
    if (entries.length === 0) return

    const controller = new AbortController()
    const timer = setTimeout(async () => {
      let success = false
      let nextPreview: Record<string, MoneyDto | null> | null = null
      try {
        const amounts = entries.map(([, amount]) => amount)
        const response = await fetch(previewEndpoint, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ amounts }),
          signal: controller.signal,
        })
        if (response.ok) {
          const body = (await response.json()) as unknown
          if (body !== null && typeof body === "object" && !Array.isArray(body)) {
            const egp = (body as { egp?: unknown }).egp
            if (Array.isArray(egp) && egp.length >= entries.length) {
              const next: Record<string, MoneyDto | null> = {}
              let valid = true
              for (let i = 0; i < entries.length; i += 1) {
                const [levelKey] = entries[i]
                const value = egp[i]
                if (!isMoneyDto(value)) {
                  valid = false
                  break
                }
                next[levelKey] = value
              }
              if (valid) {
                nextPreview = next
                success = true
              }
            }
          }
        }
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return
      }

      // Apply only if the request still matches the latest draft snapshot for these keys.
      const latest = draftPricesRef.current
      const stillMatches = entries.every(([levelKey, amount]) => latest[levelKey] === amount)
      if (!stillMatches) return

      if (success && nextPreview) {
        setPreviewEgp((prev) => ({ ...prev, ...nextPreview }))
      } else {
        setPreviewEgp((prev) => {
          let changed = false
          const next = { ...prev }
          for (const [levelKey] of entries) {
            if (levelKey in next) {
              delete next[levelKey]
              changed = true
            }
          }
          return changed ? next : prev
        })
      }
    }, 250)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [previewEndpoint, levels, draftPrices])

  if (levels.length === 0) {
    return (
      <section className="mt-3" aria-label="مصفوفة أسعار البيع">
        <p className="text-sm text-muted" data-testid="sell-matrix-empty">
          لا توجد فئات تسعير لهذا المنتج.
        </p>
      </section>
    )
  }

  return (
    <section className="mt-3" aria-label="مصفوفة أسعار البيع">
      <ul className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3" data-testid="sell-matrix-levels">
        {levels.map((level) => (
          <MatrixRow
            key={level.levelKey}
            level={level}
            currency={currency}
            costEgpValue={costEgp.value}
            previewEgp={previewEgp[level.levelKey]}
            onDraftPrice={onDraftPrice}
            onSubmit={onSubmit}
          />
        ))}
      </ul>
    </section>
  )
}
