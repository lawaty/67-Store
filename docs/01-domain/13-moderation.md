# 13 — Moderation

`Docs / 01 Domain / Moderation`

Status: Decided (model) · Planned (services, Phase 1).

The moderation context owns reports and enforcement. It is the only context that
decides whether content stays visible.

## Records

| Record | Fields | Notes |
| --- | --- | --- |
| Report | id, `reporterClientId`, target type (post / comment / profile), target id, reason, note, status, `reviewedBy`, timestamps | one row per reporter per target |
| Moderation action | id, target type, target id, action (hide / remove / restore / suspend / warn), reason, `actorId`, timestamp | **immutable** |

## Hide-first

- A target auto-hides at three distinct reporters.
- A report in the sexual or self-harm category hides immediately.
- A hide is reversible; a remove is not shown to the author again.

## Enforcement ladder

dismiss → hide → remove → suspend. Suspension is applied to the client through
`accounts` (`Client.suspended`), never by editing rows by hand. Every step writes
an immutable action row: who, when, why.

## Invariants

- Every hide, remove, restore and suspend has a matching action row.
- Reporter identity is visible to moderators only, never to the reported client.
- Reports never delete data; removal is a status change.
- Limits are enforced, not advisory: creation rate limits use database window
  counts per client (no external queue). Sustained abuse escalates to suspension.

## Published language

`report(...)`, `hideTarget(...)`, `removeTarget(...)`, `restoreTarget(...)`,
`listQueue()`, `applyAction(...)`. Content and profiles never decide visibility
themselves.

## Dependencies

`content`, `profiles`, and `accounts` (suspension).

## Out of scope

Automated or AI moderation, appeals workflow, and law-enforcement tooling. The
queue is reviewed by an admin; that is an operating commitment, not a feature.
