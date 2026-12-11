# Data and persistence

`Docs / Architecture / Data and persistence`

Status: Decision: Accepted · Implementation: In progress.

- Each component owns its data; other components see it only
  through the interface of the component that owns it.
- Records that carry history are never hard-deleted:
  reference data is deactivated, enforcement records are
  immutable, and treasury funding records are append-only.
  Domain records are archived rather than deleted, because
  community data is meaningful.
- The schema changes only through releases.
- Money is owned by the store, not by the platform.
- Benefits and reputation records are owned by the
  reputation domain ([reputation and benefits](../domain/contexts/reputation-and-benefits.md)).
