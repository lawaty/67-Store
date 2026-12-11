# Domain overview

`Docs / Domain / Overview`

Status: Decision: Accepted · Implementation: In progress.

The documentation answers five reader questions, each in its own section: what we are building and why lives in [product](../product/overview.md); what the concepts and rules mean lives here in the domain; how the system should behave lives in [specifications](../specifications/journeys.md); how it is designed lives in [architecture](../architecture/overview.md); how it is built and run lives in [operations](../operations/development.md).

## Domain map

```mermaid
flowchart LR
    Identity[Identity]
    Community[Community]
    Reputation[Reputation and benefits]
    Moderation[Moderation]
    Coaching[Coaching]
    Store[Store]
    AITools[AI tools]
    Community --> Identity
    Moderation --> Community
    Reputation -->|contributions evaluated| Community
    Coaching -->|team membership, coach role| Identity
    Store -->|client, StorePurchaseTier| Identity
    AITools -.->|planned| Community
```

| Context | Responsibility | Page |
| --- | --- | --- |
| Identity | Who the client is: accounts, profiles, platform roles. | [Identity](contexts/identity.md) |
| Community | Posts, comments, reactions, feed, graph, notifications. | [Community](contexts/community.md) |
| Reputation and benefits | Contribution outcomes, engagement progression, benefits. | [Reputation and benefits](contexts/reputation-and-benefits.md) |
| Moderation | Reports and enforcement; visibility decisions. | [Moderation](contexts/moderation.md) |
| Coaching | Tutoring and the standard guides. | [Coaching](contexts/coaching.md) |
| Store | Top-ups, pricing, treasury, orders. | [Store](contexts/store.md) |
| AI tools | Planned game intelligence tools. | [AI tools](contexts/ai-tools.md) |

These are domain contexts, not deployable units. The runtime view is [architecture/diagrams](../architecture/diagrams.md).
