# DynamoDB profile storage (proposal; not deployed)

One NestJS backend on Vercel. Auth remains a separately injected gateway.
The DynamoDB adapter implements the same ProfileRepository as Postgres.
This branch intentionally does not activate the DynamoDB runtime before an
identity provider and isolated AWS resources are verified. No credentials,
account resource, or table creation takes place during application requests.

## Schema v1

Partition key ownerId (verified identity subject), sort key id (UUID).
Fields: label, birth (document), createdAt, updatedAt, schemaVersion=1.
All reads use Query/GetItem; all writes include both keys. Updates use atomic
condition expressions; create cannot overwrite an existing item. No Scan or
secondary index. Strongly consistent reads; owner lists are sorted after
retrieval. The item schema version and numbered CloudFormation file establish
the migration baseline; later schema changes require a separately tested,
versioned migration, not request-time infrastructure changes.

## Proposed deployment

* Dedicated AWS account/project and region, separate preview and production
  tables/roles. Never reopen the previously paused Aurora project.
* PAY_PER_REQUEST, no provisioned compute. Initial maximum read/write
  throughput 5 / 2 request units per second. Limits throttle bursts and
  aren't an absolute spending cap. Review regional storage, request,
  backup/transfer costs and billing alarms before deploying.
* Named CloudFormation stack per environment using 0001-profiles.yaml.
  The template retains tables on stack removal/replacement and enables
  deletion protection. It creates no EC2/RDS, replicas, backups, streams,
  or extra indexes. No infrastructure created through this change.
* Existing Vercel team-mode IAM OIDC provider ARN must be confirmed. The
  role trusts only this project and one deployment environment, and can
  only CRUD/query its own table. No long-lived IAM user credentials or
  browser-side AWS access.
* Set profile table name, explicitly pinned database AWS region, and role ARN
  server-side. Wire through the composition root only after auth is selected.
  See https://vercel.com/docs/oidc/aws and
  https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/on-demand-capacity-mode-max-throughput.html.
* Cognito Lite is a proposed managed identity provider (email registration,
  verified email, password reset and Google federation); it is not wired
  or provisioned here. Google callback would change to the Cognito user-pool
  domain's /oauth2/idpresponse; no credential changes yet. Avoid implementing
  an unaudited custom credential/session store merely to switch databases.

## Test

Run `npm run test:dynamodb` with VDIMENSIONS_TEST_DYNAMODB_ENDPOINT
set to a local DynamoDB emulator, e.g. http://127.0.0.1:8000. The tests refuse
non-loopback endpoints, supply synthetic credentials and create/delete only
a fresh random test table. No live AWS access needed.
