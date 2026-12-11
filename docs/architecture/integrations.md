# Integrations

`Docs / Architecture / Integrations`

Status: Decision: Accepted · Implementation: In progress.

Three external systems, each behind one boundary, so no
surface or domain rule depends on the shapes of an external
system. The [store domain](../domain/overview.md) consumes
these boundaries, and [Diagrams](diagrams.md) shows where
they sit in the system.

- **MLBB profile API** (`arena.rone.dev`) — the primary
  evidence for player verification. It is best-effort and
  never blocks onboarding.
- **G2Bulk** — the top-up distributor, behind one adapter,
  so fulfilment depends on the boundary rather than on the
  distributor.
- **Binance P2P** — the USDT to EGP reference rate. Buyer
  prices use the treasury weighted-average cost, never the
  market quote directly.
