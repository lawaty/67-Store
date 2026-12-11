# Development

`Docs / Operations / Development`

Status: Decision: Accepted · Implementation: In progress.

How Moba 4FuN (M4F) is built and documented.

## How we build

**TDD.** Tests verify the documented rules: a test should verify a rule, not
become the only place the rule is explained. Behaviour is written against the
documented rule first, then made to pass.

**DDD.** The domain docs own the language and boundaries; strategic boundaries
live in the [domain map](../domain/overview.md), and the code follows the
documented model. TDD governs how we write the code; DDD governs what we name
it after.

## Documentation rules

- One canonical product definition lives in
  [product/overview](../product/overview.md); every other page links to it or
  uses a one-line summary. Short summaries are allowed; they are not competing
  sources of truth.
- Two status axes on every page: decision (Proposed / Accepted / Superseded /
  Rejected) and implementation (Not started / In progress / Implemented /
  Blocked). A rule can be accepted but not implemented. No compound statuses.
- Record open questions explicitly — an unanswered question is not a failure;
  an unanswered question disguised as a rule is.
- Consequential choices get lightweight ADRs
  ([decisions](../architecture/decisions.md)) — Context, Decision,
  Alternatives, Consequences.
- Document a concept when it reduces meaningful ambiguity, preserves an
  important decision, or helps someone perform a task.
- The docs are organized around the questions a reader needs answered, not
  around methodologies: DDD is how we reason about the domain; C4 is how we
  communicate architecture; TDD is how we verify behavior; BDD scenarios where
  useful; ADRs for consequential decisions.

## Per-type templates

Omit empty sections; no boilerplate.

### Product overview

Sections: Purpose, Problem, Target users, Value proposition, Capabilities,
Scope and non-goals, Principles.

### Domain context

Sections: Purpose, Responsibilities, Boundaries, Actors, Ubiquitous language,
Business rules, Workflows, Entities and invariants where needed, Dependencies,
Open questions.

### Architecture decision record

Sections: Context, Decision, Alternatives considered if relevant, Consequences.

### Functional specification

Sections: Purpose, Actors, Preconditions, Main scenario, Alternative
scenarios, Business rules, Acceptance criteria.

## Document states

- **Draft** — captures current understanding, including uncertainty.
- **Accepted** — the relevant decisions have been reviewed and accepted.
- **Superseded** — replaced by a newer decision or model.

Do not wait for a draft to become perfect before working on another area.

Every page carries the two-axis status line (Decision + Implementation). The
document state (Draft, Accepted, Superseded) is shown only when it differs from
the default: a page in exploration shows "Draft" alongside its status line; a
page replaced by a newer model shows "Superseded". Pages that are simply
Accepted show only the two-axis status line.

## Definition of done for a document

- [ ] One clearly defined purpose.
- [ ] Explicit scope and responsibilities.
- [ ] Important terms defined or linked.
- [ ] Decisions distinguishable from assumptions and open questions.
- [ ] Important rules unambiguous.
- [ ] Relevant workflows and exceptional cases covered.
- [ ] Relationships to other documents linked.
- [ ] Status reflects reality.
