# DynamoDB accounts and kundali profiles

The EC2 application uses its IAM role for DynamoDB access. AWS access keys are
not needed in the application environment or browser.

| Table | Partition key | Sort key |
| --- | --- | --- |
| `vedim-users-prod` | `userId` | None |
| `vedim-identities-prod` | `identityId` | None |
| `vedim-kundali-profiles-prod` | `userId` | `profileId` |

All keys are strings. The profiles table has an ALL-projection global secondary
index named `userId-updatedAt-index`, with partition key `userId` and string sort
key `updatedAt`. Timestamps use UTC ISO 8601 with milliseconds. Lists use
descending order and pagination. Each profile stores its label and validated
birth details in `birth`, using the same shape as the existing profile API.

A user record contains an independently generated UUID, `firstName`, `lastName`,
`displayName`, `email`, `emailVerified`, `avatarUrl`, `createdAt` and `updatedAt`.
First and last names come from Google's `given_name` and `family_name` claims.
Missing names remain empty. Returning sign-ins preserve the saved user fields.

A Google identity record has `identityId=google:<sub>`, `userId`, `provider`,
`providerUserId`, `recordType=identity` and `createdAt`. It is created atomically
with the user record. Users with matching emails and different provider subjects
remain separate accounts. Adding another provider requires an explicit linking
flow that authenticates both accounts.

The identities table also holds temporary authentication records.

| Key prefix | Purpose |
| --- | --- |
| `session:` | SHA-256 hash of an opaque session token, user ID and seven-day expiry |
| `oauth:` | Hashed state, hashed browser binding, PKCE verifier, nonce and ten-minute expiry |
| `rate:` | Atomic per-address sign-in and callback counters in one-minute windows |

Enable TTL on this table using `expiresAtEpoch`. Identity mappings have no TTL.
Session and OAuth expiry is enforced by the application independently of delayed
TTL cleanup. OAuth state consumption uses a conditional delete, so only one
callback can consume a flow. Google access and refresh tokens are not persisted.

## Runtime configuration

Use [the environment example](vedim.env.example) as a reference for public settings
in `/etc/vedim/vedim.env`. This file is root-owned with mode `600` on EC2.
Google credentials and `APP_ORIGIN` come from [runtime secrets](../secrets/README.md)
when `APP_SECRETS_ENABLED=true`.
`ACCOUNT_STORAGE=dynamodb` selects this backend explicitly. When it is omitted,
the presence of DynamoDB table variables also selects DynamoDB. The Postgres
backend remains available for existing deployments through `ACCOUNT_STORAGE=postgres`.

Configure `APP_ORIGIN` with the exact canonical HTTPS origin, without a trailing
slash. Configure the Google OAuth web client's redirect URI as
`<APP_ORIGIN>/api/auth/callback/google`. Local development can use
`http://localhost:3000` with that callback registered in Google Console. No
`DATABASE_URL` or `BETTER_AUTH_SECRET` is required for the DynamoDB backend.

The production origin must be explicit. Missing credentials or origin leaves
account operations unavailable. Upload secret changes and restart with
`npm run secrets:push -- --restart`, or restart the service after a console edit.
Avoid `VITE_` prefixes for server credentials.

## Verification

`npm run test:dynamodb` runs against a local DynamoDB container, using synthetic
AWS credentials and unique temporary tables. Set
`VDIMENSIONS_TEST_DYNAMODB_ENDPOINT` to its loopback URL. The suite starts the
real Nest API and uses the production repositories and OIDC library. Only the
external Google discovery, token and JWKS HTTP responses are simulated.
Signed test ID tokens exercise valid, wrong-audience, wrong-issuer, expired,
wrong-nonce, invalid-signature and unverified-email cases. The tests also cover
concurrent user creation, browser-bound single-use OAuth state, durable sessions,
session revocation, rate limits, profile ownership, updates and index pagination.
Temporary tables are removed after the test. GitHub Actions runs this suite
before deployment, alongside the existing tests.

`npm run smoke:dynamodb` verifies the configured AWS tables through the current
AWS identity. It creates synthetic user, identity, session and profile records,
checks saves, updates, ownership and sorted lists, then removes the temporary
records. It does not exercise an interactive Google login. CodeDeploy runs this
check from EC2 after every release, and a failure triggers deployment rollback.

On EC2, systemd can run the smoke check as the application user with the service
environment loaded.

```bash
sudo systemd-run --quiet --wait --pipe --collect --uid=vedim --property=WorkingDirectory=/opt/vedim/app --property=EnvironmentFile=/etc/vedim/vedim.env --setenv=PATH=/opt/nodejs/node24/bin:/usr/local/bin:/usr/bin:/bin /opt/nodejs/node24/bin/node --import tsx scripts/smoke-dynamodb.ts
```
