# 14 — Verification

`Docs / 01 Domain / Verification`

Status: Decided (model) · Planned (services, Phase 2).

The verification context turns claims into verified claims. It owns the only
trust signals on the platform.

## Three tiers, one mechanism

| Tier | What is verified | Evidence |
| --- | --- | --- |
| Verified player | a `GamingProfile` belongs to the client | name-code challenge: the platform issues a code, the player puts it in their in-game name or bio, an admin confirms; or screenshot review |
| Verified account | the client is notable | manual admin grant with a stated reason |
| Verified expert | skill in one role or one hero | a credential scoped to a role or hero, reviewed by an admin |

Every decision is a row with evidence, reviewer, timestamp and revocation. There
is no role system; badges are derived from these rows (see
[02 Identity](02-identity.md)).

## Records

- `VerificationRequest` — who asked, for which tier and scope, with evidence
  references, status and reviewer.
- `ExpertCredential` — the grant: `clientId`, scope type (role or hero), scope id,
  evidence, granted by, granted at, revoked at, revoke reason.

## Invariants

- At most one live credential per `(clientId, scope)`.
- Evidence is stored privately, minimised, access-logged, and deletable on
  request.
- Revoking a credential immediately removes the corresponding badge and pauses
  any course listing in that scope (coaching reads the credential live).
- A credential never grants permissions; it grants a claim.

## Published language

`isVerifiedExpert(clientId, scope)`, `credentialsFor(clientId)`,
`requestVerification(...)`, `grant(...)`, `revoke(...)`.

## Dependencies

`profiles` and the game-profile claim it verifies.

## Out of scope

RBAC, staff permissions, and course listings (coaching). Review is manual at
launch; criteria for verified accounts are deliberately not invented before there
are users.
