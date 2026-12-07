# Contexts and zones

`Docs / 02 Architecture / Contexts and zones`

Status: Decided (structure) · Planned (services).

The application is a set of bounded contexts, one directory per context under
`src/`. `src/architecture.test.ts` enforces the zone matrix: a context's files
live in its zone, and only its `index.ts` may be imported across a boundary.
`src/frontend/boundary.test.ts` keeps pages and actions out of backend modules.

## Community contexts

| Context | Owns | May import |
| --- | --- | --- |
| `profiles` | social profile, taxonomy joins | `accounts` |
| `graph` | follow, block, mute | `profiles` |
| `content` | posts, comments, reactions, feed queries | `profiles`, `graph` |
| `moderation` | reports, queue, enforcement log | `content`, `profiles`, `accounts` |
| `verification` | verification requests, expert credentials | `profiles` |
| `coaching` | course listings, enquiries | `verification`, `profiles` |
| `notifications` | notifications and delivery | `profiles` |

The edges form a DAG. `content` does not import `moderation`: reports are created
by moderation, and hiding is `moderation → content`.

## Commerce contexts

`catalogue`, `cart`, `checkout`, `ordering`, `payments`, `fulfilment`, `promos`,
`wallet`, `treasury`, plus the shared `accounts` zone. They are peers of the
community contexts in the zone matrix; the product demotion is a documentation
and navigation decision, not a code boundary.

## Shared zones

`accounts`, `shared`, `i18n`, `infrastructure`, `integration`, `api`, `app`,
`workers`, `tracking`, `alerts`, `backoffice`, `jobs`, `frontend`,
`world-client`.

## Rules

- One `index.ts` per context; it is the only published language.
- New contexts are declared in `FEATURES` in `src/architecture.test.ts`; the
  boundary test fails until they are.
- Frontend code never imports backend modules.
- A context never imports another context's internals, only its published
  language.
- Every context document sits in `docs/01-domain` and is named after the context.

## Not a context

- **Feed** — a query over `content` and `graph`.
- **Analytics** — a query over `treasury` and `ordering`.
- **Taxonomy** — reference data owned by `profiles` and read by others.

## The anchor

Identity is the anchor for every social context: all social rows key on
`clientId`, and authentication stays in `accounts`
(see [Identity](../01-domain/02-identity.md)).

## Components

```mermaid
flowchart LR
  U[Clients] --> WEB[Community web app]
  U --> SHOP["/top-up section"]
  WEB --> API[Route handlers and server actions]
  SHOP --> API
  ADMIN[Back office] --> API
  API --> DOM[Domain contexts]
  DOM --> DB[(MariaDB)]
  DOM --> REDIS[(Redis)]
  DOM --> G2B[G2Bulk]
  DOM --> P2P[P2P rate]
  DOM --> PAY[Custom checkout]
  API --> SSE[SSE hub]
```
