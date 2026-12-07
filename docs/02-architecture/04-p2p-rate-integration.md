# 03 — P2P Rate Integration

`Docs / 02 Architecture / P2P Rate Integration`

Status: decided

## Intent

The dashboard needs a reference EGP price of 1 USDT on the peer-to-peer market. The design keeps the external provider behind a port with cached reads and graceful degradation.

## Shape

```mermaid
flowchart TD
  Dashboard[/management] --> Reader[P2pRateReader]
  Reader --> Cache[in-process TTL cache (configured sync interval)]
  Cache -->|hit| Dashboard
  Reader -->|miss/stale on error| Provider[Binance P2P adapter]
  Provider -->|quote| Reader
  Reader -->|on success| LastKnown[(rate:usdt:p2p:last)]
  Reader -->|on failure| ExpiredCache[Expired cache]
  ExpiredCache --> Manual[(rate:usdt:p2p)]
  Manual --> LastKnown
  LastKnown --> Unavailable[unavailable]
```

## Port and reader

- Port/types: `src/treasury/ports/p2p-quote.ts` defines `P2pRate` (`egpPerUsdtValue`, `fetchedAt`, `source`, `stale`, optional per-method rates and `range`), `P2pQuote`, `P2pQuoteProvider.readQuote(options?)`, and `P2pRateError`. Rates and ranges are milli-EGP per 1 USDT.
- Reader: `src/treasury/application/p2p-rate.ts` exports `createP2pRateReader({ provider, settings, tracking, now, ttlMs? })`. It keeps an in-process cache whose TTL follows the configured sync interval (default 300 seconds, minimum 300, maximum 10,800). A cache hit requires the same outlier sigma; a miss calls the provider.
- On a fresh quote the reader updates the cache, writes the last-known price (`rate:usdt:p2p:last`), records a tracking sample, and returns a non-stale `binance-p2p` rate. On provider failure it falls back to the expired cache (stale `binance-p2p`) → the manual override `rate:usdt:p2p` (`settings:manual`) → the last-known `rate:usdt:p2p:last` (`settings:last-known`) → `null` (unavailable). The dashboard renders the unavailable state on outage and never crashes.
- The scheduled job and dashboard read paths use `createP2pRateReader().read()`; the persisted dashboard read is `readP2pLatestRate(settings, nowIso)`, which returns the last-known rate and marks it stale when it is older than twice the sync interval.

## Binance P2P adapter

- Location: `src/integration/binance-p2p/`
- Uses the public search endpoint to fetch sell ads.
- Considers only ads with at least 200 USDT `tradableQuantity` and not platform-promoted (item-level `privilegeType` is non-null); it then takes the median of the 10 cheapest eligible ads and requires a minimum of 3 valid ads, using integer-only parsing for prices.
- Returns a `P2pQuote` for the reader.

## History and dashboard range

Fresh quotes append to the shared tracking table as a 90-day hourly history keyed by UTC hour (`YYYY-MM-DDTHH:00:00.000Z`); the current hour is a point immediately when observed. At the default 5-minute sync interval the reader fetches up to 12 times an hour, and those observations accumulate into that hour's single point, so the history holds at most 24 hourly points per day. Observations in the same UTC hour accumulate into that hour's point: the hour's min/max widen and the cached observed-offers count with the price sum weight the hour's average. The dashboard P2P card shows the range aggregated over the configured window in hours, default 24 hours. The observed-offers count is an internal cached value used to weight the average; it is not displayed.

## Settings keys

- `rate:usdt:p2p`: manual override written via `/api/admin/settings`.
- `rate:usdt:p2p:last`: auto-persisted after successful fetches by the reader.
- `rate:usdt:p2p:window_hours`: dashboard aggregation window in hours (1-720, default 24); the `rate:usdt:p2p:window_days` key is read as a fallback (days × 24) and deleted when the hours key is written.
- `rate:usdt:p2p:sync_interval_seconds`: reader sync interval, default 300 seconds (5 minutes), minimum 300 seconds, maximum 10,800 seconds. A stored `300` is honored as 300.

## Testing

Tests inject a fake fetch and never hit the network.
