import { formatMinor } from "@/frontend/format"

export type ProductWeeklyMarginRow = {
  readonly productId: string
  readonly productName: string
  readonly weekStart: string
  readonly marginUsdValue: number
}

export type ProductWeeklyMarginsProps = {
  readonly rows: readonly ProductWeeklyMarginRow[]
}

export default function ProductWeeklyMargins({
  rows,
}: ProductWeeklyMarginsProps) {
  return (
    <article className="card">
      <div className="card-body">
        <p className="card-kicker">الهوامش</p>
        <h2 className="text-lg font-bold text-ink">هوامش المنتجات الأسبوعية</h2>
        <p className="card-desc mt-1">الهامش الإجمالي لكل منتج حسب أسبوع البدء.</p>

        {rows.length === 0 ? (
          <p className="empty mt-4">لا توجد هوامش أسبوعية بعد.</p>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-2xl border border-line">
            <table className="table">
              <thead>
                <tr>
                  <th className="text-start">المنتج</th>
                  <th className="text-start">بداية الأسبوع</th>
                  <th className="text-end">الهامش (USD)</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const label = row.productName.trim().length > 0 ? row.productName : row.productId
                  return (
                    <tr key={`${row.productId}:${row.weekStart}`}>
                      <td className="text-start">
                        {label === row.productId ? (
                          <span className="num" dir="ltr">{row.productId}</span>
                        ) : (
                          label
                        )}
                      </td>
                      <td className="text-start">
                        <span className="num" dir="ltr">{row.weekStart}</span>
                      </td>
                      <td className="text-end">
                        <span className="num font-bold text-ink" dir="ltr">
                          {formatMinor(row.marginUsdValue, "USD")} USD
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </article>
  )
}
