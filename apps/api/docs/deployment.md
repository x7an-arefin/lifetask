# Deployment

## Node.js

```bash
npm ci
npm run build
node scripts/migrate.mjs up        # with the production environment loaded
node dist/main.js
```

- Provide configuration through environment variables or a secret manager; see [environment variables](environment-variables.md).
- `staging` and `production` fail closed: the process exits when a required setting is missing or unsafe.
- `GET /health/live` is the liveness probe, `GET /health/ready` the readiness probe.
- The server stops accepting connections on `SIGTERM`/`SIGINT`, flushes telemetry and closes the database pool.
- Run `npm run outbox:process` from a scheduler if you disable the built-in poller (`OUTBOX_POLL_INTERVAL_MS=0`).

## Cloudflare Workers

`wrangler.jsonc` deploys the compiled `dist/worker.js`. Replace the placeholder D1 database ids and bucket names before deploying.

```bash
npx wrangler d1 create lifetask-api
npx wrangler d1 migrations apply lifetask-api --remote
npx wrangler secret put BETTER_AUTH_SECRET
npx wrangler secret put PLUNK_API_KEY
npx wrangler secret put PLUNK_WEBHOOK_SECRET
npm run worker:deploy
```

The cron trigger processes the email outbox every minute.

### CockroachDB through Hyperdrive

Create the Hyperdrive configuration with caching disabled, then put its id into the `hyperdrive` entries of `wrangler.jsonc`:

```bash
npx wrangler hyperdrive create lifetask-api-db --connection-string="postgresql://USER:PASSWORD@HOST:26257/DATABASE?sslmode=verify-full" --caching-disabled
```

Caching must be off. Hyperdrive otherwise serves reads from a cache for up to 60 seconds without invalidating it on writes, which breaks sign-out, bans and every read that follows a write. `npx wrangler hyperdrive get <id>` shows the setting of an existing configuration, and `npx wrangler hyperdrive update <id> --caching-disabled` switches the cache off.

Apply the migrations from a machine that can reach the database. The script needs the database settings only: `DATABASE_PROVIDER=cockroachdb DATABASE_URL='postgresql://…' npm run db:migrate`.

For `wrangler dev`, point the binding at a development database. The connection string needs a password, even if the server ignores it:

```bash
export CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE="postgresql://root:password@127.0.0.1:26257/defaultdb?sslmode=disable"
npm run worker:dev
```

Local `wrangler dev` connects straight to that database; Hyperdrive's pooling and caching are not involved. To try the real Hyperdrive configuration before deploying, run `npx wrangler dev --remote`, which runs the Worker on Cloudflare.

To connect without Hyperdrive, remove the `hyperdrive` entries from `wrangler.jsonc` and set `DATABASE_URL` as a secret. The Worker then connects to the database directly, and every request pays the full connection handshake.

### TiDB Cloud through the serverless driver

Set `DATABASE_URL` as a secret (`npx wrangler secret put DATABASE_URL`). The driver needs a TiDB Cloud Starter or Essential cluster and no binding. Apply the migrations over the MySQL protocol of the same cluster: `DATABASE_PROVIDER=tidb DATABASE_URL='mysql://…' npm run db:migrate`. There is no local equivalent of the TiDB Cloud HTTP endpoint, so `wrangler dev` needs a real cluster for this provider.

### Runtime limits

| Capability | Node.js | Workers |
|---|---|---|
| `sqlite`, `tidb` (mysql2), `local` storage | yes | no |
| `d1`, R2 binding | no | yes |
| `cockroachdb` | yes | yes, through Hyperdrive or a direct connection |
| `tidb-serverless` | yes | yes |
| Better Auth | yes, with every database | yes, with `d1`, `cockroachdb` and `tidb-serverless` |
| Metrics export | OTLP | not available from the platform exporter |

### Cost notes (Cloudflare, checked 2026-11-13)

An allowance is not the same as free: usage beyond it is billed or, on the Free plan, rejected.

| Product | Free plan allowance | Paid plan |
|---|---|---|
| Workers | 100,000 requests/day, 10 ms CPU per invocation | $5/month minimum, 10M requests and 30M CPU-ms included |
| D1 | 5M rows read/day, 100k rows written/day, 5 GB | 25B rows read and 50M rows written per month included |
| R2 | 10 GB-month, 1M class A and 10M class B operations per month | $0.015/GB-month, no egress fee |
| Hyperdrive | 100,000 queries/day | unlimited queries |
| Workers Logs | 200,000 events/day, kept 3 days | 20M events/month included, then $0.60 per million; kept 7 days |

CPU time is the allowance to check first. Better Auth hashes passwords with scrypt, and one hash took about 60 ms of CPU with the native Node.js implementation on the machine that built this template. That is six times the 10 ms a Free plan invocation may use, so expect email-and-password sign-up and sign-in to need the Workers Paid plan. This was measured outside Cloudflare and not verified on a deployed Worker; read the CPU time of real requests in Workers Logs before relying on either plan.

## Continuous integration

`.github/workflows/ci.yml` installs with the lockfile, then runs type checking, linting, tests, OpenAPI validation and the docs check, and builds. `deploy.yml` deploys per environment; the production environment should require reviewers in GitHub.
