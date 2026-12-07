# 11 — Feed and content

`Docs / 03 Specs / Feed and content`

Status: Planned (Phase 1).

## Scope

Writing posts, commenting, reacting, and reading a feed. No ranking, no direct
messages, no stories, no video in v1.

## Composer

- Text post with a length limit.
- One optional image per post if the upload path generalises cheaply; otherwise
  text-only in Phase 1.
- Comments are one level deep; a reply to a comment is a comment on the same post.

## Feed

Two views, both reverse-chronological:

- **Following** — posts by clients the viewer follows.
- **All** — recent public posts.

Both apply one shared filter: the viewer never sees posts or comments by clients
they blocked or muted, and never sees content that is not `visible`.

## Rules

- Creation is rate-limited per client using database window counts.
- Every post and comment carries a status (`visible`, `hidden`, `removed`) from
  the first migration.
- A removed post stays in storage for the moderation record but is not rendered.
- Reactions are unique per client per target; counts are derived.

## Acceptance

- A followed author's new post appears in the Following feed.
- A blocked author's posts appear in neither feed.
- A post hidden by moderation disappears from both feeds and its detail page.
- A client cannot post more than the rate limit within the window; the limit
  returns a clear error rather than a generic failure.
- Commenting on a removed post is rejected.
