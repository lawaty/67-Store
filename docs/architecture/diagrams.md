# Diagrams

`Docs / Architecture / Diagrams`

Status: Decision: Accepted · Implementation: In progress.

## Product ecosystem map

What question this answers: how the product areas relate to each
other and to the outside world.

```mermaid
flowchart LR
    players[Players]
    team[M4F team and admins]
    m4f["Moba 4FuN (M4F) community"]
    store[Store]
    coaching[Coaching]
    aitools["AI tools (planned)"]
    mlbb["MLBB profile API - arena.rone.dev"]
    g2bulk["G2Bulk - top-up distributor"]
    p2p["Binance P2P - USDT/EGP reference"]
    players -->|joins and plays| m4f
    team -->|runs and moderates| m4f
    m4f --> store
    m4f --> coaching
    m4f --> aitools
    m4f -->|verifies players via| mlbb
    m4f -->|fulfils top-ups via| g2bulk
    m4f -->|reads reference rate via| p2p
```

## System context

What question this answers: who uses the system, and which external
systems does it depend on.

```mermaid
C4Context
    title System context for Moba 4FuN (M4F)
    Person(guest, "Guest", "Anonymous visitor")
    Person(player, "Player", "Registered player")
    Person(team, "M4F team", "Runs the community")
    Person(admin, "Admin", "Operates and moderates the platform")
    System(m4f, "Moba 4FuN (M4F)", "The knowledge-driven MLBB player community")
    System_Ext(mlbbapi, "MLBB profile API", "arena.rone.dev, best-effort identity proof")
    System_Ext(g2bulk, "G2Bulk", "Top-up distributor")
    System_Ext(p2p, "Binance P2P", "USDT to EGP reference rate")
    Rel(guest, m4f, "Browses")
    Rel(player, m4f, "Uses")
    Rel(team, m4f, "Runs")
    Rel(admin, m4f, "Administers")
    Rel(m4f, mlbbapi, "Verifies via")
    Rel(m4f, g2bulk, "Fulfils via")
    Rel(m4f, p2p, "Reads the market rate via")
```

## Containers

What question this answers: which actual deployable or runnable
units the system consists of.

M4F deploys as a single Next.js application — one process containing the UI,
the server and API, and the in-process worker loop. MariaDB holds the data;
Redis provides transient state alongside. Encrypted backups go to external R2
storage. Deployment detail is [TBD](../operations/deployment.md).

```mermaid
C4Container
title M4F — deployable containers
Container(nextjs, "Next.js app", "Next.js", "One process: the UI, the server and API, and the in-process worker loop")
ContainerDb(mariadb, "MariaDB", "The platform data")
ContainerDb(redis, "Redis", "Transient state alongside")
System_Ext(r2, "R2 storage", "Encrypted off-site backups")
System_Ext(mlbbapi, "MLBB profile API", "arena.rone.dev")
System_Ext(g2bulk, "G2Bulk", "Top-up distributor")
System_Ext(p2p, "Binance P2P", "USDT to EGP reference rate")
Rel(nextjs, mariadb, "Reads and writes")
Rel(nextjs, redis, "Uses")
Rel(nextjs, r2, "Backs up to")
Rel(nextjs, mlbbapi, "Verifies players via")
Rel(nextjs, g2bulk, "Fulfils top-ups via")
Rel(nextjs, p2p, "Reads the market rate via")
```

## Components

What question this answers: how the inside of a single container
is organized, where one such view is justified.

Component views will be added inside a real container when the
internals of that container justify one. The internal organization
of the product is the [domain map](../domain/overview.md), not a
runtime claim.
