/**
 * Validates and trims process environment variables, exposing typed configuration.
 * This is the only place environment keys are read.
 */
export type PaymentMode = "fake" | "custom"

export type Env = {
  readonly g2bulkApiKey: string
  readonly g2bulkBaseUrl: string
  readonly g2bulkWebhookSecret: string
  readonly supportEmail: string
  readonly paymentMode: PaymentMode
  readonly authSecret: string
  readonly adminPassword: string
  readonly jobsSecret: string
  readonly allowFakeFulfilment: boolean
  readonly allowFakePayments: boolean
  readonly workersAutostart: boolean
  readonly workersTickIntervalMs: number
  readonly coinPurchasesEnabled: boolean
  readonly appUrl: string
}

const PAYMENT_MODES: readonly PaymentMode[] = ["fake", "custom"]

export function readEnv(source: Record<string, string | undefined>): Env {
  const g2bulkApiKey = source.G2BULK_API_KEY?.trim()
  if (!g2bulkApiKey) {
    throw new Error("G2BULK_API_KEY is required")
  }

  const baseUrl = source.G2BULK_BASE_URL?.trim() || "https://api.g2bulk.com"
  const g2bulkBaseUrl = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl

  const g2bulkWebhookSecret = source.G2BULK_WEBHOOK_SECRET?.trim() || ""

  const supportEmail = source.SUPPORT_EMAIL?.trim().toLowerCase() || ""
  if (supportEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail)) {
    throw new Error("SUPPORT_EMAIL must be a valid email address")
  }

  const paymentMode = (source.PAYMENT_PROVIDER?.trim().toLowerCase() || "fake") as PaymentMode
  if (!PAYMENT_MODES.includes(paymentMode)) {
    throw new Error("PAYMENT_PROVIDER must be one of fake, custom")
  }

  const authSecret = source.AUTH_SECRET?.trim() || ""
  const adminPassword = source.ADMIN_PASSWORD?.trim() || ""
  const jobsSecret = source.JOBS_SECRET?.trim() || ""
  const allowFakeFulfilment = source.ALLOW_FAKE_FULFILMENT?.trim().toLowerCase() === "true"
  const allowFakePayments = source.ALLOW_FAKE_PAYMENTS?.trim().toLowerCase() === "true"
  const workersAutostart = source.WORKERS_AUTOSTART?.trim().toLowerCase() !== "false"
  const rawWorkersTickIntervalMs = source.WORKERS_TICK_INTERVAL_MS?.trim()
  const parsedWorkersTickIntervalMs =
    rawWorkersTickIntervalMs === undefined || rawWorkersTickIntervalMs === ""
      ? 60_000
      : Number(rawWorkersTickIntervalMs)
  const workersTickIntervalMs =
    Number.isInteger(parsedWorkersTickIntervalMs) && parsedWorkersTickIntervalMs > 0
      ? parsedWorkersTickIntervalMs
      : 60_000
  const coinPurchasesEnabled = source.ALLOW_COIN_PURCHASES?.trim().toLowerCase() === "true"

  let appUrl = source.APP_URL?.trim() || ""
  if (appUrl.endsWith("/")) {
    appUrl = appUrl.slice(0, -1)
  }
  if (appUrl && !appUrl.startsWith("http://") && !appUrl.startsWith("https://")) {
    throw new Error("APP_URL must be an absolute http(s) URL")
  }

  return {
    g2bulkApiKey,
    g2bulkBaseUrl,
    g2bulkWebhookSecret,
    supportEmail,
    paymentMode,
    authSecret,
    adminPassword,
    jobsSecret,
    allowFakeFulfilment,
    allowFakePayments,
    workersAutostart,
    workersTickIntervalMs,
    coinPurchasesEnabled,
    appUrl,
  }
}
