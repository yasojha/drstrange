# Runtime secrets

Edit private JSON files locally and upload their key/value pairs to AWS Secrets
Manager. Each file becomes one secret entry under the namespace in
[manifest.json](manifest.json). The initial `runtime.json` becomes
`vedim/prod/runtime` in `ap-southeast-2`.

```text
secrets/
  manifest.json          tracked namespace, region and filename list
  examples/runtime.json  tracked template with empty values
  local/runtime.json     private values, ignored by Git and Vercel
```

The deployment bundle includes only `secrets/manifest.json`. Local values are
never uploaded to GitHub or S3 by the deployment workflow. AWS Secrets Manager
stores the JSON fields as key/value pairs. Several keys can share one entry.

## Local workflow

```bash
npm run secrets:init
```

This copies the examples into `secrets/local/` without overwriting existing
files. Edit `secrets/local/runtime.json` with the exact HTTPS `APP_ORIGIN`,
Google OAuth `GCP_CLIENT_ID` and `GCP_CLIENT_SECRET`. Values must be strings.
Empty values are allowed and deliberately leave sign-in unconfigured.

```bash
npm run secrets:push -- --dry-run
npm run secrets:push
```

The optional dry run reads AWS and reports proposed changes without writing.
The upload command creates missing entries, updates changed values and skips
identical values. It validates all local files first and prints names and key
names without printing values. Local JSON is authoritative for the entire entry.
Removing a key from a file removes it from the next uploaded value. Removing a
file from the manifest does not delete its AWS secret.

To upload and reload the EC2 app in one command, use the configured WSL SSH alias.

```bash
npm run secrets:push -- --restart
```

This restarts `vedim.service` through `ssh vedim` and waits for the API health
check. A code deployment also reloads secrets at startup. The app keeps values
in process memory and does not fetch them on every request or copy them into
an environment file on disk.

## Additional integrations

For another group, add its filename to `manifest.json`, add a template under
`examples/`, then create the corresponding file under `local/`. Each JSON object
contains uppercase environment-variable names and string values. Keys must be
unique across groups. Publish changes to the manifest so EC2 knows which entries
to load. The instance can read only the `vedim/prod/` namespace and cannot upload,
change or delete secrets. Uploads use your local AWS CLI profile's credentials
through the AWS SDK's standard credential provider chain.

`APP_SECRETS_ENABLED=true` enables runtime loading on EC2. The default is disabled
for existing deployments and tests that use their own environment. When enabled,
cloud values replace matching environment values, including empty strings.
Missing entries, malformed JSON or AWS permission errors stop startup, so an
incorrect release fails its deployment health check and can roll back.
CodeDeploy rolls back code revisions. Secret versions are managed separately.

DynamoDB credentials do not belong in these files. The app uses temporary AWS
credentials from its EC2 instance role for both DynamoDB and Secrets Manager.
