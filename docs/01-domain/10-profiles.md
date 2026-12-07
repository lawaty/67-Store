# 10 — Profiles

`Docs / 01 Domain / Profiles`

Status: Decided (model) · Planned (services, Phase 1).

The profiles context owns a client's public persona. It does not own
authentication, and it does not own the social graph.

## The persona

`SocialProfile` is 1:1 with `Client`:

| Field | Rule |
| --- | --- |
| `clientId` | unique; the anchor (see [02 Identity](02-identity.md)) |
| `handle` | unique; public slug at `/u/{handle}`; defaults to the account username |
| `displayName` | free text, length-bounded |
| `bio` | free text, length-bounded |
| `avatarUrl` | optional |
| `interests` | references the interest taxonomy |
| `status` | visible / hidden (moderation-enforced) |

Roles and heroes are many-to-many through join tables (`SocialProfileRole`,
`SocialProfileHero`), because "find coaches for hero X" must be queryable.

## Provisioning

A profile is created lazily the first time a signed-in client visits a social
surface or performs a social action. Store-only visitors never get a profile row,
and no client is shown a "create your profile" wall.

## Handle rules

- Lowercase slug, URL-safe, unique across all profiles.
- A small reserved list (route names such as `top-up`, `management`, `api`).
- Changing a handle is allowed but rate-limited; links to the old handle break,
  which is stated to the user.

## Invariants

- One profile per client. Multiple personas are refused.
- A profile never carries a role or permission; trust lives in `verification`.
- Hiding a profile does not delete its posts; it hides the persona surface.

## Published language

What crosses the boundary: `getProfile(clientId)`, `getProfiles(clientIds)`,
`handleExists(handle)`, and a read-only `ProfileView` (handle, display name,
avatar, roles, heroes). Other contexts read profiles through this language only.

## Dependencies

`accounts` (the client and its username). Taxonomy reference data is read through
this context, not duplicated.

## Out of scope

Following (graph), content (content), verification and badges (verification),
notifications (notifications).
