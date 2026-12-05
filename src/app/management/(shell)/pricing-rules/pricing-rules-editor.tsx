"use client"

import { useState } from "react"
import { SubmitButton } from "@/app/submit-button"
import type { PricingRuleBandDto, PricingRuleFormulaDto, PricingRulesDto } from "@/api/contracts"
import { MILLI_PER_UNIT } from "@/shared/money"
import { percentFromDisplay, percentToDisplay } from "@/shared/percent"

type LevelInfo = { key: string; title: string; percent: number }

type Props = {
  readonly initialRules: PricingRulesDto
  readonly levels: readonly LevelInfo[]
  readonly onSave: (formData: FormData) => void | Promise<void>
}

function formulaToDisplay(formula: PricingRuleFormulaDto) {
  return {
    basePercent: String(percentToDisplay(formula.basePercent)),
    slopePerUnit: String(percentToDisplay(formula.slopePerUnit)),
  }
}

function costToDisplay(milli: number): string {
  return String(milli / MILLI_PER_UNIT)
}

function resolveFormulaDisplay(
  levelMargins: Readonly<Record<string, PricingRuleFormulaDto>>,
  level: LevelInfo,
): { basePercent: string; slopePerUnit: string } {
  const formula = levelMargins[level.key]
  if (formula) return formulaToDisplay(formula)
  return { basePercent: String(percentToDisplay(level.percent)), slopePerUnit: "0" }
}

type FormulaDisplay = { basePercent: string; slopePerUnit: string }
type BandDisplay = {
  id: string
  name: string
  minCostValue: string
  maxCostValue: string
  reserve: FormulaDisplay
  levelMargins: Record<string, FormulaDisplay>
}

type RulesDisplay = {
  version: 1
  default: { reserve: FormulaDisplay; levelMargins: Record<string, FormulaDisplay> }
  bands: BandDisplay[]
}

function toDisplay(rules: PricingRulesDto, levels: readonly LevelInfo[]): RulesDisplay {
  const levelMargins: Record<string, FormulaDisplay> = {}
  for (const level of levels) {
    levelMargins[level.key] = resolveFormulaDisplay(rules.default.levelMargins, level)
  }
  return {
    version: 1,
    default: {
      reserve: formulaToDisplay(rules.default.reserve),
      levelMargins,
    },
    bands: rules.bands.map((band) => {
      const margins: Record<string, FormulaDisplay> = {}
      for (const level of levels) {
        margins[level.key] = resolveFormulaDisplay(band.levelMargins, level)
      }
      return {
        id: band.id,
        name: band.name,
        minCostValue: costToDisplay(band.minCostValue),
        maxCostValue: band.maxCostValue === null ? "" : costToDisplay(band.maxCostValue),
        reserve: formulaToDisplay(band.reserve),
        levelMargins: margins,
      }
    }),
  }
}

function parseFormula(display: FormulaDisplay): PricingRuleFormulaDto {
  const base = Number(display.basePercent)
  const slope = Number(display.slopePerUnit)
  return {
    basePercent: Number.isFinite(base) ? percentFromDisplay(base) : 0,
    slopePerUnit: Number.isFinite(slope) ? percentFromDisplay(slope) : 0,
  }
}

function parseCost(value: string): number {
  const usd = Number(value)
  if (!Number.isFinite(usd)) return 0
  return Math.round(usd * MILLI_PER_UNIT)
}

function toDto(display: RulesDisplay, levels: readonly LevelInfo[]): PricingRulesDto {
  const defaultMargins: Record<string, PricingRuleFormulaDto> = {}
  for (const level of levels) {
    const f = display.default.levelMargins[level.key]
    if (f) defaultMargins[level.key] = parseFormula(f)
  }
  const bands: PricingRuleBandDto[] = display.bands.map((band) => {
    const margins: Record<string, PricingRuleFormulaDto> = {}
    for (const level of levels) {
      const f = band.levelMargins[level.key]
      if (f) margins[level.key] = parseFormula(f)
    }
    const maxRaw = band.maxCostValue.trim()
    return {
      id: band.id.trim(),
      name: band.name.trim(),
      minCostValue: parseCost(band.minCostValue),
      maxCostValue: maxRaw === "" ? null : parseCost(maxRaw),
      reserve: parseFormula(band.reserve),
      levelMargins: margins,
    }
  })
  return {
    version: 1,
    default: {
      reserve: parseFormula(display.default.reserve),
      levelMargins: defaultMargins,
    },
    bands,
  }
}

function FormulaInputs({
  label,
  value,
  onChange,
}: {
  label: string
  value: FormulaDisplay
  onChange: (next: FormulaDisplay) => void
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="field">
        <label>{label} — نسبة أساسية (٪)</label>
        <input
          type="number"
          inputMode="decimal"
          step="0.01"
          value={value.basePercent}
          onChange={(e) => onChange({ ...value, basePercent: e.target.value })}
        />
      </div>
      <div className="field">
        <label>{label} — ميل (٪ لكل دولار)</label>
        <input
          type="number"
          inputMode="decimal"
          step="0.01"
          value={value.slopePerUnit}
          onChange={(e) => onChange({ ...value, slopePerUnit: e.target.value })}
        />
      </div>
    </div>
  )
}

function LevelMarginsTable({
  levels,
  margins,
  onChange,
  title,
}: {
  levels: readonly LevelInfo[]
  margins: Record<string, FormulaDisplay>
  onChange: (key: string, next: FormulaDisplay) => void
  title: string
}) {
  return (
    <div className="mt-4">
      <h4 className="text-sm font-semibold">{title}</h4>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-right text-muted">
              <th className="px-2 py-2">المستوى</th>
              <th className="px-2 py-2">نسبة أساسية (٪)</th>
              <th className="px-2 py-2">ميل (٪ لكل دولار)</th>
            </tr>
          </thead>
          <tbody>
            {levels.map((level) => {
              const f = margins[level.key] ?? { basePercent: "0", slopePerUnit: "0" }
              return (
                <tr key={level.key} className="border-t border-line">
                  <td className="px-2 py-2 font-medium">{level.title}</td>
                  <td className="px-2 py-2">
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      className="w-28"
                      value={f.basePercent}
                      onChange={(e) => onChange(level.key, { ...f, basePercent: e.target.value })}
                    />
                  </td>
                  <td className="px-2 py-2">
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      className="w-28"
                      value={f.slopePerUnit}
                      onChange={(e) => onChange(level.key, { ...f, slopePerUnit: e.target.value })}
                    />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function PricingRulesEditor({ initialRules, levels, onSave }: Props) {
  const [state, setState] = useState<RulesDisplay>(() => toDisplay(initialRules, levels))

  function updateDefaultReserve(next: FormulaDisplay) {
    setState((s) => ({ ...s, default: { ...s.default, reserve: next } }))
  }
  function updateDefaultMargin(key: string, next: FormulaDisplay) {
    setState((s) => ({
      ...s,
      default: { ...s.default, levelMargins: { ...s.default.levelMargins, [key]: next } },
    }))
  }
  function updateBand(index: number, patch: Partial<BandDisplay>) {
    setState((s) => ({
      ...s,
      bands: s.bands.map((b, i) => (i === index ? { ...b, ...patch } : b)),
    }))
  }
  function updateBandReserve(index: number, next: FormulaDisplay) {
    updateBand(index, { reserve: next })
  }
  function updateBandMargin(index: number, key: string, next: FormulaDisplay) {
    setState((s) => ({
      ...s,
      bands: s.bands.map((b, i) =>
        i === index ? { ...b, levelMargins: { ...b.levelMargins, [key]: next } } : b,
      ),
    }))
  }
  function addBand() {
    const margins: Record<string, FormulaDisplay> = {}
    for (const level of levels) {
      margins[level.key] = { basePercent: String(percentToDisplay(level.percent)), slopePerUnit: "0" }
    }
    setState((s) => ({
      ...s,
      bands: [
        ...s.bands,
        {
          id: crypto.randomUUID(),
          name: "",
          minCostValue: "0",
          maxCostValue: "",
          reserve: { basePercent: "0", slopePerUnit: "0" },
          levelMargins: margins,
        },
      ],
    }))
  }
  function removeBand(index: number) {
    setState((s) => ({ ...s, bands: s.bands.filter((_, i) => i !== index) }))
  }

  const dto = toDto(state, levels)
  const invalid = state.bands.some((b) => b.name.trim() === "" || b.id.trim() === "")

  return (
    <form action={onSave} className="mt-6 grid gap-6">
      <input type="hidden" name="game" value="mlbb" />
      <input type="hidden" name="rules" value={JSON.stringify(dto)} />

      <section className="rounded-2xl border border-line bg-surface p-5 shadow-e1 sm:p-6">
        <h2 className="text-base font-semibold">القاعدة الافتراضية</h2>
        <p className="hint mt-1">تُطبّق عندما لا تقع التكلفة ضمن أي شريحة.</p>
        <div className="mt-4">
          <h3 className="text-sm font-semibold">الاحتياطي</h3>
          <FormulaInputs label="الاحتياطي" value={state.default.reserve} onChange={updateDefaultReserve} />
        </div>
        <LevelMarginsTable
          levels={levels}
          margins={state.default.levelMargins}
          onChange={updateDefaultMargin}
          title="هوامش المستويات"
        />
      </section>

      <section className="rounded-2xl border border-line bg-surface p-5 shadow-e1 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">شرائح التكلفة</h2>
            <p className="hint mt-1">تُطبّق الشريحة المطابقة لتكلفة المنتج (بالدولار).</p>
          </div>
          <button type="button" className="btn" onClick={addBand}>
            إضافة شريحة
          </button>
        </div>

        <div className="mt-4 grid gap-4">
          {state.bands.length === 0 ? <p className="hint">لا توجد شرائح.</p> : null}
          {state.bands.map((band, index) => (
            <div key={band.id || index} className="rounded-xl border border-line p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-semibold">شريحة {index + 1}</h3>
                <button type="button" className="btn" onClick={() => removeBand(index)}>
                  حذف الشريحة
                </button>
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <div className="field">
                  <label>الاسم</label>
                  <input
                    type="text"
                    required
                    value={band.name}
                    onChange={(e) => updateBand(index, { name: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>أقل تكلفة (USD)</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.001"
                    min="0"
                    value={band.minCostValue}
                    onChange={(e) => updateBand(index, { minCostValue: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>أعلى تكلفة (USD، فارغ = ∞)</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.001"
                    min="0"
                    value={band.maxCostValue}
                    onChange={(e) => updateBand(index, { maxCostValue: e.target.value })}
                    placeholder="∞"
                  />
                </div>
              </div>

              <div className="mt-4">
                <h4 className="text-sm font-semibold">الاحتياطي</h4>
                <FormulaInputs
                  label="الاحتياطي"
                  value={band.reserve}
                  onChange={(next) => updateBandReserve(index, next)}
                />
              </div>

              <LevelMarginsTable
                levels={levels}
                margins={band.levelMargins}
                onChange={(key, next) => updateBandMargin(index, key, next)}
                title="هوامش المستويات"
              />
            </div>
          ))}
        </div>
      </section>

      <div className="flex justify-end">
        <SubmitButton className="btn btn-primary" disabled={invalid}>
          حفظ قواعد التسعير
        </SubmitButton>
      </div>
      {invalid ? <p className="hint text-ember">أكمل اسم ومعرّف كل شريحة قبل الحفظ.</p> : null}
    </form>
  )
}
