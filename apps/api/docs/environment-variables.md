# Environment variables

Validated at start-up by `src/core/config/env.ts`. Invalid or unsafe configuration stops the process with a list of problems; secret values are never printed.

On Cloudflare Workers set non-secret values under `vars` in `wrangler.jsonc` and secrets with `wrangler secret put`.

| Variable | Default | Description |
|---|---|---|
| `NODE_ENV` | development | `development`, `test`, `staging` or `production`. `staging` and `production` fail closed. |
| `APP_NAME` | project name | Service name used in logs and telemetry. |
| `APP_URL` | http://localhost:3000 | Public base URL. Must be https in staging and production. Also a trusted origin for authentication. |
| `HOST` | 127.0.0.1 | Listen address of the Node.js server. |
| `PORT` | 3000 | Listen port of the Node.js server. |
| `LOG_LEVEL` | info | `debug`, `info`, `warn` or `error`. |
| `CORS_ORIGINS` | empty | Comma-separated allowed browser origins; also trusted by Better Auth. Required in production. Wildcards are rejected. |
| `BODY_LIMIT_BYTES` | 1048576 | Maximum JSON request body. |
| `RATE_LIMIT_MAX` | 120 | Requests per client per window. |
| `RATE_LIMIT_WINDOW_MS` | 60000 | Rate-limit window. |
| `REQUEST_TIMEOUT_MS` | 15000 | Upper bound for outbound work started by a request. |
| `DATABASE_PROVIDER` | sqlite | `sqlite`, `cockroachdb`, `tidb`, `tidb-serverless` or `d1`. |
| `DATABASE_URL` | none | Connection URL for `cockroachdb`, `tidb` and `tidb-serverless`. Secret. |
| `SQLITE_PATH` | :memory: | SQLite file path. In-memory is refused in production. |
| `DATABASE_ALLOW_SQLITE_IN_PRODUCTION` | false | Explicit opt-in to run SQLite in staging or production. |
| `DATABASE_POOL_MAX` | 10 | Connection pool size on Node.js. On Workers the size of the per-request pool for `cockroachdb`, capped at 5. |
| `DATABASE_MAX_RETRIES` | 3 | Transaction retries after serialization failures or write conflicts. |
| `AUTH_PROVIDER` | better-auth | `better-auth` or `mock`. |
| `AUTH_ALLOW_MOCK` | false | Second switch required for `mock`; only honoured in development and test. |
| `AUTH_COOKIE_SAMESITE` | automatic | Optional `lax` or `none` cookie policy. Defaults to `none` for cross-origin HTTPS deployments and `lax` otherwise. |
| `BETTER_AUTH_SECRET` | none | Signing secret, at least 32 characters. Secret. |
| `INTERNAL_MCP_SECRET` | none | Optional shared HMAC secret (32+ chars) for internal `mcp-worker` service-principal headers. Secret. |
| `EMAIL_PROVIDER` | console | `plunk`, `console` or `disabled`. `console` is refused in production. |
| `EMAIL_FROM` | none | Verified sender address. Required for `plunk`. |
| `PLUNK_API_KEY` | none | Plunk secret key (`sk_...`). Secret. |
| `PLUNK_API_URL` | https://next-api.useplunk.com | Plunk API base URL; change only when self-hosting. |
| `PLUNK_WEBHOOK_SECRET` | none | Shared secret for webhook requests, at least 24 characters. Secret. |
| `EMAIL_MAX_ATTEMPTS` | 5 | Send attempts before a message is dead-lettered. |
| `EMAIL_RETRY_BASE_MS` | 30000 | First retry delay; doubles each attempt. |
| `EMAIL_RETRY_MAX_MS` | 3600000 | Retry delay ceiling. |
| `EMAIL_PROCESSING_TIMEOUT_MS` | 300000 | Age after which a `processing` message is considered stale. |
| `EMAIL_SEND_TIMEOUT_MS` | 10000 | Timeout of one provider call. |
| `OUTBOX_POLL_INTERVAL_MS` | 15000 | Outbox polling interval on Node.js; `0` disables the poller. |
| `OUTBOX_BATCH_SIZE` | 20 | Messages processed per poll. |
| `STORAGE_PROVIDER` | local | `b2`, `r2` or `local`. `local` is refused in production. |
| `STORAGE_BUCKET` | none | Bucket name for the S3-compatible API. |
| `STORAGE_ENDPOINT` | none | S3 endpoint, for example `https://s3.us-west-004.backblazeb2.com`. |
| `STORAGE_REGION` | provider default | Signing region (`auto` for R2). |
| `STORAGE_ACCESS_KEY_ID` | none | S3 access key id. Secret. |
| `STORAGE_SECRET_ACCESS_KEY` | none | S3 secret key. Secret. |
| `STORAGE_LOCAL_DIR` | .data/storage | Directory used by `local` storage. |
| `STORAGE_SIGNING_SECRET` | none | Signs local download URLs, at least 24 characters. Secret. |
| `STORAGE_MAX_BYTES` | 10485760 | Maximum upload size. |
| `STORAGE_ALLOWED_MIME` | image/png,image/jpeg,application/pdf,text/plain | Allowed upload content types; each is verified against the file signature. |
| `STORAGE_PRESIGN_TTL_SECONDS` | 300 | Lifetime of presigned download URLs. |
| `MONITORING_PROVIDER` | none | `none`, `otlp` or `newrelic`. |
| `OTLP_ENDPOINT` | none | OTLP/HTTP base URL. |
| `OTLP_HEADERS` | none | Comma-separated `key=value` headers. May contain secrets. |
| `NEW_RELIC_LICENSE_KEY` | none | New Relic license key sent as `api-key`. Secret. |
| `NEW_RELIC_REGION` | us | `us`, `eu` or `jp`. |

## Production rules

- `DATABASE_PROVIDER=sqlite` needs `DATABASE_ALLOW_SQLITE_IN_PRODUCTION=true` and a file path.
- `AUTH_PROVIDER=mock`, `EMAIL_PROVIDER=console` and `STORAGE_PROVIDER=local` are rejected.
- `APP_URL` must be https and `CORS_ORIGINS` must not be empty.
