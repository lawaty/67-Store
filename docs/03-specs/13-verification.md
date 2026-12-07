# 13 — Verification

`Docs / 03 Specs / Verification`

Status: Planned (Phase 2).

## Scope

Three verification tiers: verified player, verified account, verified expert.
Review is manual; there is no role system.

## Verified player

The client starts a claim for a saved game profile. The platform issues a
one-time code; the client puts the code in their in-game name or bio and submits.
An admin confirms by checking the game. Screenshot evidence is accepted as a
fallback. On confirmation the profile shows a verified badge.

## Verified account

An admin grants notability with a stated reason. There is no public application
in v1 and no invented criteria before there are users.

## Verified expert

A client applies for a credential scoped to one role *or* one hero, with evidence.
An admin reviews and grants or rejects. The credential records scope, evidence,
reviewer, grant time, and revocation.

## Rules

- At most one live credential per client per scope.
- Evidence is private, minimised, access-logged, and deletable on request.
- Revoking a credential removes the badge and pauses any course listing in that
  scope.
- A verification never grants permissions.

## Acceptance

- A correct name-code challenge results in a verified-player badge.
- An incorrect code is rejected with a clear message.
- An expert credential is required before a course can be listed in that scope.
- Revoking a credential immediately removes the badge and pauses listings.
- Evidence is not readable by other clients.
