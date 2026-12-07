# 10 — Profiles and identity

`Docs / 03 Specs / Profiles and identity`

Status: Planned (Phase 1).

## Scope

Creating and editing a social profile, linking a game account, and viewing a
public persona. Authentication itself is unchanged and outside this spec.

## First visit

A signed-in client who opens a social surface for the first time is provisioned a
profile lazily:

- handle defaults to the account username, made unique;
- display name defaults to the username;
- the profile is private-by-omission until the client fills it in, but it is
  reachable at `/u/{handle}`.

There is no "create your profile" wall. Guest visitors to the shop never get a
profile.

## Editing

The client can edit display name, bio, avatar, interests, roles and heroes.
Roles and heroes come from the admin-maintained taxonomy. A handle change is
allowed but rate-limited, and the client is warned that old links break.

## Game account

A client can add a game profile: in-game name, user id, server id. This is a
*claim* until verification proves it (see `13-verification.md`). The profile page
shows the badge only when the claim is verified.

## Privacy and safety

- Public by default; the client may hide the profile.
- A blocked client cannot see the profile or its content.
- A hidden profile hides the persona surface, not the client's existing posts;
  moderation handles content.

## Acceptance

- First social visit by a signed-in client creates exactly one profile.
- Handles are unique and URL-safe; a reserved route name is rejected.
- Editing roles/heroes persists and is visible on `/u/{handle}`.
- Adding a game profile without verification shows no verified badge.
- A hidden profile returns not-found to other clients but remains editable by its
  owner.
