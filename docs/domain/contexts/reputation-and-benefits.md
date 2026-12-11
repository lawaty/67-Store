# Reputation and benefits

`Docs / Domain / Contexts / Reputation and benefits`

Status: Decision: Accepted · Implementation: Not started.

## Purpose

The Reputation and Benefits domain encourages players to improve their capabilities and contribute valuable knowledge to the M4F community. It tracks contribution outcomes, maintains users' engagement progression, and determines the benefits they earn through participation.

## Responsibilities

- Track contribution outcomes.
- Maintain users' engagement progression.
- Determine the benefits earned through participation.

## Boundaries

This context does not own expertise recognition, moderation enforcement, or store pricing. It consumes contribution outcomes and membership status from other contexts and exposes entitlements for them to consume.

## Actors

- Players, who contribute and progress.
- Authorized M4F reviewers, who issue penalties.
- Admins, who oversee the domain.

## Ubiquitous language

| Concept | Meaning |
| Expertise | A capability or qualification in a particular area |
| Contribution | Something a user provides to the community |
| Community feedback | Signals that help M4F identify contributions for review |
| M4F evaluation | The authoritative assessment of a contribution when review is needed |
| Reputation / engagement | The accumulated standing earned through contributions, adjusted by authorized penalties |
| Benefits | Entitlements determined by engagement progression and applicable membership rules |
| M4F membership | An organizational status granted through M4F acceptance |

## Business rules

1. Expertise alone does not grant reputation or contribution-based benefits.
2. Meaningful contributions are the source of positive reputation progression.
3. Community feedback is informative, not authoritative.
4. Controversial opinions and constructive disagreements are permitted.
5. Negative feedback does not automatically reduce reputation.
6. Only authorized M4F reviewers can issue reputation penalties in the current phase.
7. Penalties must have an attributable decision, reason and history.
8. Benefits are calculated centrally and can be consumed by multiple platform areas.
9. M4F team membership is distinct from reputation level and expert credentials.

## Workflows

Contribution → Evaluation (community feedback provides signals; M4F review provides authoritative decisions where needed) → Reputation (positive contribution outcomes increase standing; only authorized, manually issued M4F penalties decrease it in the current phase) → Engagement level (progression tier derived from reputation) → Benefits (store discounts, coaching benefits, AI allowances and other entitlements).

```mermaid
flowchart LR
    Contribution[Contribution] --> Evaluation[Evaluation]
    Evaluation --> Reputation[Reputation]
    Reputation --> Engagement[Engagement level]
    Engagement --> Benefits[Benefits]
```

Separate related concepts: Expertise (capability that can improve contribution quality; no direct entitlement) and Team membership (an accepted organizational status with additional privileges).

## Entities

- Contribution
- Reputation / engagement
- Engagement level
- Benefits

## Dependencies

- [Identity](identity.md)
- [Moderation](moderation.md)
- [Community](community.md)
- [Glossary](../glossary.md)
- ADRs [decisions](../../architecture/decisions.md)

## Open questions

- Should reputation decay over time?
- Can a penalty be appealed?
- How should a penalty affect existing benefits?
- Can team membership be revoked independently of reputation?

Exact point values, thresholds and penalty severities are separate policy decisions, not yet decided.
