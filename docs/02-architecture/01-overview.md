# Architecture Overview

`Docs / 02 Architecture / Overview`

Status: Building.

## Principle

One platform, several surfaces: a shared domain, with the community as the
primary surface and the shop as one section.

## What runs today

- Next.js App Router with React and TypeScript, standalone Node behind PM2 and
  OpenLiteSpeed.
- Prisma and MariaDB; Redis for transient state.
- The shop works against a sandbox distributor; staging runs the fake payment
  adapter.
- Seven social contexts are scaffolded (`profiles`, `graph`, `content`,
  `moderation`, `verification`, `coaching`, `notifications`) with
  published-language barrels; no social services exist yet (Phase 0→1).

## Surfaces

Community web app (primary), the `/top-up` shop section, the `/management` back
office, and the workers.

## Contexts

Bounded contexts live under `src/<context>` with pure domain and Prisma
repositories. The zone matrix is enforced by `src/architecture.test.ts`; see
[Contexts and zones](02-contexts-and-zones.md).

## Integrations

- **G2Bulk** — distributor and fulfilment; not a payment provider.
- **P2P rate** — USDT/EGP reference rate.
- **Custom checkout** — the platform's own payment adapter; no third-party
  gateway.
- **SSE** — notifications for clients and live events for admins.
- **Workers** — in-process tick loop plus a cron safety net.

## Deployment

See [Deployment](07-deployment.md).
