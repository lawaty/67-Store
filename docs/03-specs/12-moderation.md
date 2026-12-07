# 12 — Moderation

`Docs / 03 Specs / Moderation`

Status: Planned (Phase 1).

## Scope

Reporting content, the admin queue, hide-first enforcement, and the action log.
Moderation is an operating commitment as much as a feature.

## Reporting

Every post, comment and profile has a report affordance for signed-in clients.
A report records the reporter, the target, a reason from a fixed list
(harassment, hate, spam, sexual, violence, self-harm, other), an optional note,
and a status.

## Hide-first

- A target auto-hides at three distinct reporters.
- Sexual and self-harm reports hide immediately at one report.
- Hiding is reversible; removal is not re-shown to the author.

## Queue and enforcement

The admin queue at `/management` shows open reports with the target preview and
the reporters' count. The enforcement ladder is dismiss → hide → remove →
suspend. Suspension is applied through `accounts` (`Client.suspended`), never by
editing rows by hand.

Every action writes an immutable `ModerationAction`: actor, target, action,
reason, timestamp. There is no editing or deleting the log.

## Acceptance

- Three distinct reports auto-hide the target.
- A sexual report hides it at once.
- The queue shows only open reports and lets an admin dismiss, hide, remove, or
  suspend.
- Every enforcement action produces exactly one action row.
- A suspended client cannot sign in or act.
- Reporter identity is not exposed to the reported client.
