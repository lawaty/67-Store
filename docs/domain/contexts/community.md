# Community

`Docs / Domain / Contexts / Community`

Status: Decision: Accepted · Implementation: In progress.

## Purpose

The social fabric: relationships, contributions and discussions, the feed, and notifications.

## Responsibilities

- Follow, block, and mute connections.
- Posts, comments, and reactions.
- The feed: personalized from stated roles, heroes, and tags, with a cold-start fallback for any MLBB player; reverse-chronological in v1.
- Notifications: belong to the client, never leak content the recipient cannot see, delivered live to signed-in clients.

## Boundaries

Community is the core the platform is built around. It consumes identity (the client) and is governed by moderation (visibility) and evaluated by reputation (contribution outcomes). It does not own identity, reputation, or moderation.

## Actors

- Normal users, who author content and follow others.
- Guests, who can contribute anonymously with a distinct unverified marker.
- The features that trigger notifications.

## Ubiquitous language

Community terms are defined in the [Glossary](../glossary.md).

## Business rules

- One reaction per client per post or comment.
- Everything published has a visibility state; only moderation changes it.
- Guests can contribute anonymously with a distinct unverified marker.
- Notifications belong to the client.
- A notification never leaks content the recipient cannot see.
- Notifications are delivered live to signed-in clients.
- While the platform is one process, events travel by direct call; an event bus (for example Redis Streams) is the expected path if services split out.

## Workflows

- Publish → appear in followers' feeds.
- Follow → notify the followed client.

## Entities

- Follow/Block/Mute connections
- Contribution (post, comment, reaction)
- Notification

## Invariants

- Connections belong to clients, not to handles or accounts.
- Counts reflect the live connections.
- A follow creates a notification for the followed client.
- Blocked clients see neither each other's content nor profiles.
- The feed is a query over content and who you follow; it publishes nothing itself.
- Visibility is checked at creation: a notification never leaks content the recipient cannot see.

## Dependencies

- [Identity](identity.md)
- [Moderation](moderation.md)
- [Reputation and benefits](reputation-and-benefits.md)
