# Security

`Docs / Architecture / Security`

Status: Decision: Accepted · Implementation: In progress.

- The account is authentication only: it answers who logged
  in and never carries preferences, social data or a platform
  role.
- The client is the party; everything a user does belongs
  to the client. See [identity](../domain/contexts/identity.md).
- There are three platform roles: normal user (the default),
  coach (granted to a proven expert, never self-declared)
  and admin (the operator role).
- Reputation and verification are data, not roles.
- Admins sign in to a separate admin area with one shared
  password. The admin session lasts 8 hours, and every admin
  page and action is guarded.
- Suspension is applied through the account, never by
  editing data.
