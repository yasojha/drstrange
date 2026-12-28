# EC2 deployment

The `Validate application` workflow validates pull requests and commits to `main`.
After a successful build and all tests on `main`, its deploy job uploads the
bundle to S3 and starts CodeDeploy. Manual runs of that workflow on `main` also
validate and deploy. Pull requests never receive deployment credentials.

The AWS resources use region `ap-southeast-2`.

| Resource | Name |
| --- | --- |
| EC2 instance | `i-00cadfa4a3b3e2b3e` |
| S3 bucket | `vedim-deployments-694501496270-ap-southeast-2` |
| CodeDeploy application | `vedim-drstrange` |
| Deployment group | `vedim-production` |
| GitHub OIDC role | `vedim-github-deploy-prod` |
| CodeDeploy service role | `vedim-codedeploy-service-prod` |
| Instance role | `vedim-ec2-dynamodb-prod` |

The GitHub role trusts only `yasojha/drstrange` on `refs/heads/main` and can
upload revision bundles and deploy this application. The instance role can
download these bundles and access the three Vedim DynamoDB tables. S3 public
access is blocked, encryption and versioning are enabled, and old bundles expire
after 30 days. CodeDeploy targets instances tagged `VedimDeployment=production`
and automatically rolls back failed deployments to the last successful revision.

CodeDeploy installs into `/opt/vedim/app`. nginx serves the built frontend on
port 80 and proxies `/api/` to the Node 24 API on `127.0.0.1:3001`. systemd runs
the API as the `vedim` system user and restarts it on failure. The CodeDeploy
hooks stop the API during installation, so this single-instance setup has a
brief interruption during deployment. The first deployment has no earlier
successful revision available for rollback.

The EC2 host also has Node 26 on its default PATH. The application service uses
a separate Node 24 installation in `/opt/nodejs/node24`, matching `package.json`.

Public runtime settings live in `/etc/vedim/vedim.env` with root-only read access.
Google credentials and the canonical origin are loaded from AWS Secrets Manager
at startup with `APP_SECRETS_ENABLED=true`. Manage their values through the
[local JSON workflow](../secrets/README.md). Deployment bundles exclude local
environment and secret-value files. EC2 account and profile
persistence uses the three Vedim DynamoDB tables through the instance role.
Google sign-in also requires its OAuth client credentials and the canonical
HTTPS origin. Guest functionality remains available while those are missing.
See [DynamoDB configuration](dynamodb.md) for settings and verification commands.

The initial endpoint uses HTTP on the EC2 public address. Configure a domain
and HTTPS before enabling Google sign-in. The public address can change if the
instance is stopped and started unless an Elastic IP is assigned.

Check the application and deployment revision with these commands.

```bash
ssh vedim 'sudo systemctl status vedim nginx codedeploy-agent --no-pager'
ssh vedim 'curl -fsS http://127.0.0.1/api/health'
ssh vedim 'cat /opt/vedim/app/dist/deployment.json'
ssh vedim 'sudo journalctl -u vedim -n 100 --no-pager'
```

Manually redeploy a previous successful revision from the AWS CodeDeploy
console, or use `aws deploy create-deployment` with that revision's S3 key.
