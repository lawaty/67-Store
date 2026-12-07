# 04 — Taxonomy

`Docs / 01 Domain / Taxonomy`

Status: Decided (structure) · Planned (admin UI).

The taxonomy is admin-maintained reference data shared by profiles, verification
and coaching. It is data, not code: the MLBB roster changes with every patch, so
nothing here may be a hard-coded enum.

## What it contains

| Kind | Examples | Change rate |
| --- | --- | --- |
| Role | gold, exp, mid, jungler, roam | effectively frozen |
| Hero | the current MLBB roster, with a primary role | per patch |
| Interest | a small controlled list of player interests | slow |

## Rules

- **Heroes are soft-deactivated, never deleted.** Posts, profiles, credentials and
  course listings reference them; deleting a hero would orphan history.
- **Slugs are immutable.** A display name may change; the slug is the stable key
  used in URLs and foreign keys.
- **Deactivation hides, it does not remove.** A deactivated hero disappears from
  pickers but still renders on anything that already references it.
- **No automatic sync with Moonton.** The roster is seeded from a maintained
  list and edited by an admin. An unofficial scrape is not a dependency.

## Who owns it

The tables are owned by the `profiles` context and exposed read-only to the other
contexts. Admin CRUD lives at `/management/taxonomy` (planned). There is no
public write path.

## Who references it

- `profiles` — a player selects the roles and heroes they play.
- `verification` — an expert credential is scoped to one role or one hero.
- `coaching` — a course listing is scoped to one role or one hero.

## Out of scope

Rankings, player statistics, patch notes, and anything that changes between
matches. The taxonomy says *who a player is*, not how well they played.
