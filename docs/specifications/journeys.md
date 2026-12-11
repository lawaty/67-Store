# Journeys

`Docs / Specifications / Journeys`

Status: Decision: Accepted · Implementation: In progress.

## A player joins and establishes their identity

Happy path: guest browsing, then full registration recommended, then linking a game identity, with verification best-effort and never blocking onboarding.

Key exceptions: verification may stay pending; onboarding completes regardless.

Links: [Identity](../domain/contexts/identity.md), [Community feature](features/community.md).

## A player discovers and follows other players

Happy path: feed personalization from stated roles, heroes, and tags; cold-start fallback for any MLBB player.

Key exceptions: with no follows yet, the fallback feed is used.

Links: [Community](../domain/contexts/community.md), [Community feature](features/community.md).

## A player shares knowledge and participates in discussions

Happy path: contribution, then visibility states; guests contribute anonymously with a distinct marker.

Key exceptions: content may be hidden or removed through moderation.

Links: [Community](../domain/contexts/community.md), [Community feature](features/community.md).

## A contribution receives feedback and may be reviewed by M4F

Happy path: feedback is a signal; M4F evaluation is authoritative when review is needed.

Key exceptions: negative feedback never auto-penalizes.

Links: [Moderation](../domain/contexts/moderation.md), [Community feature](features/community.md).

## A user progresses through engagement levels and unlocks benefits

Happy path: contributions lead to reputation, then an engagement level, then centrally calculated benefits.

Key exceptions: penalties come only from authorized reviewers; exact thresholds are undecided.

Links: [Reputation and benefits](../domain/contexts/reputation-and-benefits.md), [Community feature](features/community.md).

## A player receives coaching

Happy path: a coach reviews the player's own games and tells them what to do.

Key exceptions: how coaches and tutees find each other is open.

Links: [Coaching](../domain/contexts/coaching.md), [Community feature](features/community.md).

## A user purchases a top-up

Happy path: browse, validate the player, cart, confirm the total, transfer plus reference, match, fulfil per order, receipt.

Key exceptions: a failure is refunded once.

Links: [Store](../domain/contexts/store.md), [Store feature](features/store.md).

## An expert applies to join the M4F team

Happy path: expertise is recognized through an expert credential; membership is granted through M4F acceptance.

Key exceptions: membership is distinct from reputation and credentials.

Links: [Identity](../domain/contexts/identity.md), [Community feature](features/community.md).
" docs/specifications/journeys.md