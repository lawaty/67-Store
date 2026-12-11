# Architecture overview

`Docs / Architecture / Overview`

Status: Decision: Accepted · Implementation: In progress.

This section explains how Moba 4FuN (M4F) is put together at a high level.
It is organized as a small set of views, each answering a different question:

- **Product ecosystem map** — How do the product areas relate to each other
  and to the outside world?
- **System context** — Who uses the system, and which external systems does
  it depend on?
- **Containers** — Which actual deployable or runnable units make up the
  system?
- **Components, when justified** — How is the inside of a single container
  organized, where that detail helps?

Architecture drivers, architecture decisions and architecture descriptions
are three different things. Drivers are the needs the design must satisfy.
Decisions, recorded as ADRs, explain why a design exists and what was
considered instead. Descriptions, the views above, show what the design
looks like.

See [Diagrams](diagrams.md) for the views, [Decisions](decisions.md) for the
reasons behind them, [Data and persistence](data-and-persistence.md),
[Security](security.md) and [Integrations](integrations.md). Product
organization lives in the [domain map](../domain/overview.md): domain
boundaries are strategic design, not runtime units.
