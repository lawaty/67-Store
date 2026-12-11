# Architecture decisions

`Docs / Architecture / Decisions`

Status: Decision: Accepted · Implementation: In progress.

Decisions are numbered sequentially from DEC-001. Earlier numbering from the
prototype phase is not carried forward.

## DEC-001: Community feedback does not directly penalize reputation

Status: Accepted

### Context

Community reactions can be subjective and may reflect
disagreement rather than incorrect or harmful contributions.

### Decision

Community feedback is used as a signal for M4F review.
Only authorized M4F reviewers can issue reputation
penalties in the current phase.

### Consequences

- Feedback does not automatically reduce reputation.
- Penalties require an attributable manual decision.
- Future AI tools may assist review, but do not
  automatically impose penalties in the current phase.

## DEC-002: Benefits are calculated centrally

Status: Accepted

### Context

Benefits span the store, coaching and future AI tools.
Calculating them separately in each subsystem would drift
and duplicate policy.

### Decision

Benefits are resolved through one shared entitlement
capability, not calculated independently by each subsystem.
Each subsystem consumes the entitlements that capability
resolves.

### Alternatives considered

Each subsystem computing its own discounts was rejected:
progression would become inconsistent across the platform.

### Consequences

- There is one home for benefit policy.
- Subsystems consume entitlements rather than defining them.
- Changes to benefit policy propagate from one place.

## DEC-003: C4 views are named by what they show

Status: Accepted

### Context

Earlier diagrams used C4Container for business subsystems
and C4Component for feature areas, which reads as a runtime
claim about deployable units that do not exist.

### Decision

The ecosystem of product areas is a product map, drawn as a
plain flowchart. C4Context is the system context.
C4Container is reserved for actual deployable units.
Component views appear only inside a real container.

### Alternatives considered

Keeping C4 labels for product areas was rejected: it implies
runtime boundaries where there are only product areas.

### Consequences

- Diagrams no longer imply runtime boundaries that do not exist.
- The domain map carries product organization.
- Container diagrams describe only units that can actually run.

## DEC-004: One identity per client

Status: Accepted

### Context

Social activity, orders and trust must survive handle and
persona changes. A second account system, or an account that
carries roles, would fragment ownership of that history.

### Decision

The client is the single party. The account is
authentication only. Everything a user does belongs to the
client. See [identity](../domain/contexts/identity.md).

### Alternatives considered

A role-carrying account, or a second account system beside
the client, was rejected: both would fragment ownership.

### Consequences

- Social and commerce data have one anchor: the client.
- Roles and reputation are data on the client, not the account.
- Handles and personas can change without losing history.
