# Identity

`Docs / Domain / Contexts / Identity`

Status: Decision: Accepted · Implementation: In progress.

## Purpose

One identity model for the whole platform: who someone is, what they can do, and what is proven.

## Responsibilities

- The client as the party: everything a user does belongs to the client.
- The account as authentication only.
- The public persona: one per client.
- Game-identity claims and their verification.
- Expertise credentials.
- The three platform roles: normal user, coach, admin.

## Boundaries

Identity is the foundation every other context consumes. It owns who the client is, what they can do, and what is proven. It does not own content, reputation, moderation, or commerce.

## Actors

- Normal users, who claim their game identity and apply for expertise recognition.
- Admins, who review claims, grant and revoke credentials, and manage the platform.
- Coaches, who hold an expert credential.

## Ubiquitous language

Identity terms are defined in the [Glossary](../glossary.md).

## Business rules

- Everything a user does belongs to the client, never to the handle or the account.
- The account holds only sign-in details: it never carries preferences, social data, or a role.
- One persona per client.
- Verification is best-effort and never blocks onboarding.
- An expert credential, the coach role, and team membership are three distinct things. Expertise is recognized through verification; the coach role is the platform role for those who coach and review guides; team membership is an organizational status granted through M4F acceptance. They can all belong to one person but are granted independently.
- EngagementLevel (newbie / intermediate / expert) derives from reputation progression. It is distinct from StorePurchaseTier, which is the store's separate purchase-volume concept.

## Workflows

- Verify a player: the MLBB profile API is the primary evidence; the manual player-id/server-id check is the fallback.
- Apply for expertise recognition: a client submits evidence; an admin reviews and grants or revokes the credential.

## Entities

- Client
- Account
- Persona
- Game-identity claim
- Verification request
- ExpertCredential

## Invariants

- Social data belongs to the client, never to the account.
- A profile never carries a platform role.
- A game identity is a claim until verification proves it.
- Verification never blocks onboarding.
- An expert credential, the coach role, and team membership are granted independently; holding one does not imply holding another.
- EngagementLevel derives from reputation progression, not from credibility or game-account level.
- Badges show on a profile only when the claim is verified.
- Suspension is applied through the account, never by editing data.

## Dependencies

- [Community](community.md)
- [Reputation and benefits](reputation-and-benefits.md)
- [Security](../../architecture/security.md)
