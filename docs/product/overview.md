# Product overview

`Docs / Product / Overview`

Status: Decision: Accepted · Implementation: In progress.

> Moba 4FuN (M4F) is a knowledge-driven community for Mobile Legends: Bang Bang players. It helps players improve their capabilities, share what they learn, discuss strategies and game situations, and help others improve. M4F provides the environment, expertise, and review processes needed to make shared knowledge increasingly trustworthy. Community participation also connects players to coaching, game services, and future AI-powered tools.

## Problem

MLBB players want to improve and to discuss strategies and game situations, but game chat and scattered sources do not make shared knowledge trustworthy.

## Target users

MLBB players:

- **Anonymous guests** — unverified, can contribute anonymously with a distinct marker, preferences kept in the browser. Not the recommended path.
- **Registered players** — verified players with a profile and progression.
- **The M4F team** — coaches accepted through M4F membership, who write and review the standard guides.
- **Admins** — operators.

## Value proposition

A place where shared knowledge becomes increasingly trustworthy through expertise and review processes. Participation also connects players to coaching, the top-up store, and future AI-powered tools.

Discussion itself is valuable: a disagreement is not necessarily a problem waiting for an expert to resolve.

## Capabilities

The community core:

- Identities and profiles
- Following and relationships
- Contributions and discussions
- A personalized feed
- Notifications
- Player verification
- Moderation
- Reputation and benefits

Plus the subsystems under it:

- Coaching is a subsystem under the community; it provides tutoring and the team's standard guides.
- The Store (top-ups)
- AI tools (planned: replay analyzer, game assistant)

## Product ecosystem

The community is the system. The Store, AI tools and Coaching are subsystems under it. External partners:

- The MLBB profile API (arena.rone.dev)
- The top-up distributor (G2Bulk)
- Binance P2P (the USDT/EGP reference rate)

See [architecture/diagrams](../architecture/diagrams.md) for the views.

## Principles

- Knowledge-driven.
- The community is the system.
- One home per fact.
- Community feedback is informative, not authoritative.
- Expertise alone does not grant benefits.

## Scope and non-goals

In scope: the community, the store, planned AI tools, the web surface (a mobile app is planned).

Not yet decided: deployment and operations detail, legal and consent (see [operations](../operations/legal-and-consent.md)).

## Links

- [Domain map](../domain/overview.md)
- [Journeys](../specifications/journeys.md)
- [Architecture](../architecture/overview.md)
