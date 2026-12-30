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

CodeDeploy installs into `/opt/vedim/app`. An Application Load Balancer serves
HTTPS with an ACM certificate in Sydney and forwards to Node 24 on port 3001.
Node serves the built frontend and `/api/` on the same port. The instance security
group accepts port 3001 only from the ALB security group. systemd runs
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

The canonical endpoint is `https://offplane.app`. The ALB redirects HTTP and
`www.offplane.app` to that HTTPS origin. Route 53 aliases point to the ALB.
There is no Nginx or CloudFront in the serving path. TLS terminates at the ALB,
with HTTP over the VPC to Node. SSH access to the existing instance is unchanged.
The ALB incurs hourly and capacity usage charges, plus public IPv4 charges.
Resource identifiers are recorded in [alb-resources.json](alb-resources.json).

Express trusts forwarded addresses from the VPC only, and uses the last untrusted
address in the ALB-appended chain for account rate limits. Static HTML revalidates,
hashed assets cache for a year, and API paths never fall through to static files.
Register `https://offplane.app/api/auth/callback/google` on the Google OAuth client
and set `APP_ORIGIN=https://offplane.app` in the private runtime JSON.

Check the application and deployment revision with these commands.

```bash
ssh vedim 'sudo systemctl status vedim codedeploy-agent --no-pager'
ssh vedim 'curl -fsS http://127.0.0.1:3001/api/health'
ssh vedim 'cat /opt/vedim/app/dist/deployment.json'
ssh vedim 'sudo journalctl -u vedim -n 100 --no-pager'
```

Manually redeploy a previous successful revision from the AWS CodeDeploy
console, or use `aws deploy create-deployment` with that revision's S3 key.
