# 4FuN

4FuN is a social platform for Mobile Legends: Bang Bang players — real game
identities, player community, and verified expert coaching — where the top-up
shop is one section, not the product.

Players link their game account, build a profile around the roles and heroes they
play, follow each other, post and comment, and find verified experts who teach a
role or a hero. The top-up shop remains, at `/top-up`, for buying diamonds and
passes.

## Documentation

Start at [`docs/README.md`](docs/README.md). It is the only index.

| Section | Contents |
| --- | --- |
| [00 Method](docs/00-method/README.md) | TDD and DDD, and how docs are written. |
| [01 Domain](docs/01-domain/README.md) | The platform: identity, community, commerce. |
| [02 Architecture](docs/02-architecture/README.md) | System shape and contexts. |
| [03 Specs](docs/03-specs/README.md) | What each deliverable must do. |

## Status

The platform is being reworked from a top-up store into a community product.
Phase 0 (identity and bounded contexts) is in progress; the shop keeps working
while the community is built. Production domain `moba-4fun.lol` is not live yet.

## Development

Start at [`docs/README.md`](docs/README.md): it links the architecture,
deployment, and operations pages.
