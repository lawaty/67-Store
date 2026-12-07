"use client"

import { SubmitButton } from "@/app/submit-button"
import { FormModal } from "@/app/form-modal"
import { saveGateways } from "./actions"
import { brand } from "@/shared/brand"

type GatewaySettingsFormProps = {
  readonly card: boolean
  readonly wallet: boolean
  readonly crypto: boolean
  readonly coins: boolean
  readonly fulfilmentEnabled: boolean
}

export function GatewaySettingsForm({
  card,
  wallet,
  crypto,
  coins,
  fulfilmentEnabled,
}: GatewaySettingsFormProps) {
  return (
    <FormModal
      triggerLabel="تعديل إعدادات الدفع"
      title="إعدادات الدفع"
      triggerClassName="btn"
    >
      <form action={saveGateways} className="stack">
        <label className="flex items-start gap-3">
          <input type="checkbox" name="card" defaultChecked={card} className="mt-1" />
          <span>
            <span className="block font-medium text-ink">البطاقات</span>
            <span className="hint">مدفوعات البطاقات عبر Custom checkout</span>
          </span>
        </label>

        <label className="flex items-start gap-3">
          <input type="checkbox" name="wallet" defaultChecked={wallet} className="mt-1" />
          <span>
            <span className="block font-medium text-ink">المحافظ</span>
            <span className="hint">المحافظ المحمولة عبر Custom checkout</span>
          </span>
        </label>

        <label className="flex items-start gap-3">
          <input type="checkbox" name="crypto" defaultChecked={crypto} className="mt-1" />
          <span>
            <span className="block font-medium text-ink">العملات الرقمية</span>
            <span className="hint">بوابات العملات الرقمية (مؤجلة حاليًا)</span>
          </span>
        </label>

        <label className="flex items-start gap-3">
          <input type="checkbox" name="coins" defaultChecked={coins} className="mt-1" />
          <span>
            <span className="block font-medium text-ink">{brand.coinAr}</span>
            <span className="hint">الدفع من رصيد محفظة {brand.coinAr}</span>
          </span>
        </label>

        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            name="fulfilmentEnabled"
            defaultChecked={fulfilmentEnabled}
            className="mt-1"
          />
          <span>
            <span className="block font-medium text-ink">التنفيذ التلقائي</span>
            <span className="hint">تنفيذ الطلبات المدفوعة تلقائيًا</span>
          </span>
        </label>

        <p className="hint">
          إيقاف أي وسيلة دفع يزيلها من صفحة الدفع فورًا؛ وإيقاف التنفيذ التلقائي يترك الطلبات
          المدفوعة دون تنفيذ للمعالجة اليدوية.
        </p>

        <SubmitButton className="btn btn-primary">حفظ</SubmitButton>
      </form>
    </FormModal>
  )
}

export function GatewaySettingsSummary({
  card,
  wallet,
  crypto,
  coins,
  fulfilmentEnabled,
}: GatewaySettingsFormProps) {
  const gateways = [
    { label: "البطاقات", enabled: card },
    { label: "المحافظ", enabled: wallet },
    { label: "العملات الرقمية", enabled: crypto },
    { label: brand.coinAr, enabled: coins },
    { label: "التنفيذ التلقائي", enabled: fulfilmentEnabled },
  ]

  return (
    <dl className="mt-4 grid gap-2 sm:grid-cols-2">
      {gateways.map((gateway) => (
        <div
          key={gateway.label}
          className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2"
        >
          <dt className="text-sm font-medium text-ink">{gateway.label}</dt>
          <dd className={gateway.enabled ? "hud-chip text-jade" : "hud-chip text-muted"}>
            {gateway.enabled ? "مفعّل" : "معطّل"}
          </dd>
        </div>
      ))}
    </dl>
  )
}
