export const MIN_WORKER_INTERVAL_SECONDS = 30
export const MAX_WORKER_INTERVAL_SECONDS = 86_400
export const MIN_TRACKING_WINDOW_SECONDS = 3_600
export const MAX_TRACKING_WINDOW_SECONDS = 604_800
export const MIN_TRACKING_RETENTION_SECONDS = 86_400
export const MAX_TRACKING_RETENTION_SECONDS = 31_536_000
export const WORKER_SERIES_KEYS: Readonly<Record<string, string>> = { p2p: "p2p:usdt", "catalogue-sample": "product-cost" }
