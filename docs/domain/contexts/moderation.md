# Moderation

`Docs / Domain / Contexts / Moderation`

Status: Decision: Accepted · Implementation: In progress.

## Purpose

Governance of contributions and accounts: review, enforcement, and reputation penalties.

## The four distinctions

- A report is a claim that something may violate a policy.
- A community reaction is feedback about a contribution.
- A moderation decision determines whether content or an account is subject to enforcement.
- A reputation penalty changes the user's contribution standing and benefits.

## Responsibilities

- Reviewing reports and acting on them.
- Enforcing visibility decisions on content and accounts.
- Recording reputation penalties as manually reviewed M4F decisions.

## Boundaries

Moderation is the only decider of whether content stays visible. It consumes community content and identity; penalties affect reputation through a manually reviewed M4F decision. It does not own content or reputation.

## Actors

- Normal users, who report content.
- Admins, who review the queue and act.

## Ubiquitous language

Moderation terms are defined in the [Glossary](../glossary.md).

## Business rules

- A report or negative reaction must never directly reduce reputation; only a manually reviewed M4F decision can.
- Penalties require an attributable decision, a reason, and a history.
- Content visibility and user reputation are separate concerns: content may be hidden pending review without any reputation effect.
- Every enforcement action is recorded permanently and cannot be changed afterwards.
- Suspension is applied through the account, never by editing data.
- Hide-first: auto-hide at three distinct reporters; sexual or self-harm reports hide immediately.

## Workflows

- Report → review → decision → enforcement and/or penalty.

## Entities

- Report
- Moderation decision
- Penalty

## Invariants

- One report per reporter per item.
- Every action is recorded and cannot be changed afterwards.
- Content and profiles never decide their own visibility.
- A failed or dismissed report leaves reputation untouched.

## Dependencies

- [Community](community.md)
- [Reputation and benefits](reputation-and-benefits.md)
- [Identity](identity.md)
- [Decisions](../../architecture/decisions.md)
