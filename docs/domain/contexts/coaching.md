# Coaching

`Docs / Domain / Contexts / Coaching`

Status: Decision: Accepted · Implementation: Not started.

## Purpose

Coaching is a subsystem under the community; it provides tutoring and the team's standard guides.

## Responsibilities

- Tutoring: a coach reviews the games of a specific player and tells them what to do.
- The M4F team's standard guides, published in their own section.

## Boundaries

Coaching is a subsystem under the community. It is tutoring, not authored lessons: no courses, no listings, no marketplace. It consumes identity (the coach role and team membership) and community (feed separation). It does not own identity or the feed.

## Actors

- Coaches: the M4F team — a team member who coaches players and reviews guides; holds an ExpertCredential and TeamMembership, but the expert credential, the coach role, and team membership are granted independently.
- Normal users: tutees and readers.
- Admins, who choose the team.

## Ubiquitous language

Coaching terms are defined in the [Glossary](../glossary.md).

## Business rules

- Coaching is tutoring: a coach reviews the games of a specific player and tells them what to do. It is not authored lessons, courses, or a marketplace.
- Team membership is granted through M4F acceptance and is distinct from reputation level and expert credentials.
- The standard guides are published in their own section, separate from the global feed.

## Workflows

- A coach reviews a player's games and advises them.
- The M4F team writes and reviews standard guides.

## Entities

- TeamMembership
- Standard guide

## Invariants

- Coaching is tutoring, not authored lessons.
- Team members are chosen by admins from the highest-level verified experts.
- Guides are published in their own section, separate from the global feed.

## Dependencies

- [Identity](identity.md) (coach role, TeamMembership)
- [Community](community.md) (the feed separation)

## Open questions

- How coaches and tutees find each other.
- How guides are reviewed.
