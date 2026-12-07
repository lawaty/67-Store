# 03 — Documentation Rules

`Docs / 00 Method / Documentation`

Status: Decided.

How documentation is written and how it stays truthful while the product is being
rebuilt. This is the normative home for the rules every other page follows.

## One sentence, four files

The product is defined once, verbatim, in exactly four places: the root
`README.md`, `docs/README.md`, `docs/01-domain/01-overview.md`, and `AGENTS.md`.
Everywhere else links to those; nothing else restates the product definition.

## One home per fact

A decision is stated once, in the page that binds it, and linked from elsewhere.
Terms live only in `docs/01-domain/03-glossary.md`. The page tree is listed only
in `docs/README.md`. Never update a duplicate; delete it and point at the home.

## Status lines are the enforcement mechanism

Every page opens with a status line:

| Status | Means |
| --- | --- |
| `Decided` | agreed; may not be built |
| `Building` | code is in progress |
| `Planned` | named, not written or built |
| `Historical` | no longer current |
| `Working` | implemented and running |

There is no CI, so the status line and the link check are the checks. An agent
reading a page knows immediately whether it describes a decision, a half-built
thing, or an intention.

## Docs lead code by one layer-step

1. **Domain decisions are written before the services that implement them.**
   The domain page is the agreed ubiquitous language; red tests quote it.
2. **Behavioural specs are written with the first red test that exercises them.**
   A spec with no test is marked `Planned` at the top, visibly.
3. **Architecture follows running code**, except the context map, which follows
   the zone matrix and may be written when the zones are scaffolded.

## Numbering is frozen

`01–09` platform, `10–19` community, `20–29` commerce, `30–39` operations. The
numbers were assigned once during the rework and never change again. New pages
take a free slot in their range; a full range gets a deliberate, documented
re-allocation, never a silent renumber.

## Links

- Relative links inside `docs/`; root files link with `docs/…`.
- Never cite a page by bare number in prose; the link carries the path, so a move
  requires link fixes only, not prose rewrites.
- A file move is not complete until its inbound links are fixed in the same
  change.
- Run the link check at the end of every documentation batch.

## Diagrams

Mermaid fenced blocks only. No ASCII art, no PlantUML, no generated images.

## No fiction

Describe what exists, what is decided, and what is planned — labelled. Never
narrate a community that does not exist yet. The status line is what keeps the
plan and the inventory distinct.
