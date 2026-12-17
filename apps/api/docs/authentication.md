# Authentication and authorization

## Providers (`AUTH_PROVIDER`)

- `better-auth` – [Better Auth](https://better-auth.com) mounted at `/api/auth/*` through the HonestJS platform controller. Email and password sign-in is enabled with a 12-character minimum.
- `mock` – header-based identities for tests (`x-mock-user`, `x-mock-roles`). It is rejected unless `NODE_ENV` is `development` or `test` **and** `AUTH_ALLOW_MOCK=true`.

## Sessions

Sessions are HTTP-only, `SameSite=Lax` cookies, `Secure` whenever `APP_URL` is https. A session cookie is the only user-facing credential; bearer tokens are not accepted directly by this API.

For internal remote MCP calls (`apps/mcp-worker`), `SessionService` also accepts short-lived HMAC-SHA256 signed service-principal headers (`x-lifetask-service-principal`, `x-lifetask-service-ts`, `x-lifetask-service-signature`) signed with the shared `INTERNAL_MCP_SECRET`.

Passwords hashed by Better Auth use WebCrypto PBKDF2-SHA256 (`100,000` iterations) with transparent legacy scrypt verification so sign-in and sign-up remain within Cloudflare Workers CPU limits.

`trustedOrigins` for Better Auth is derived from `APP_URL` and `CORS_ORIGINS`, the same list the CORS middleware uses. Origin and CSRF checks are forced on in every environment (Better Auth disables the origin check by default when `NODE_ENV=test`).

## Roles and permissions

Permissions are declared in `src/features/permissions.ts` and compiled into Better Auth access-control roles (`createAccessControl`) together with the admin plugin statements. Each lifecycle operation declares the permission it needs:

```ts
security: { auth: 'session', permission: { resource: 'note', action: 'create' } }
```

The orchestrator rejects the request in the security phase (401 or 403) before PRE runs. Records are additionally scoped to their owner; administrators can read all records.

Promote a user with the Better Auth CLI: `npx auth@latest create-admin --email you@example.com --name "You" --role admin`.

## Cloudflare Workers

Better Auth runs on Workers with every database this backend supports there: `d1`, `cockroachdb` and `tidb-serverless`.

Workers do not allow a database connection to be used by a later request. The Better Auth instance is therefore built once per isolate, and it reaches the database through a handle that never keeps a connection beyond the request:

| Database | How Better Auth reaches it |
|---|---|
| `d1` | the D1 binding, which Better Auth supports directly |
| `cockroachdb` | a `pg` pool that belongs to the current request. The application's own queries use the same pool. It holds at most five connections and is closed after the response and its background work |
| `tidb-serverless` | a Kysely dialect over the HTTP driver (`src/infrastructure/database/tidb-serverless-dialect.ts`). Each statement is one HTTPS request; sign-up and similar multi-step operations run in one transaction |

Two settings outside this code base are required:

- **Hyperdrive must not cache queries.** Hyperdrive caches reads for up to 60 seconds by default and does not invalidate them on writes. With caching on, a signed-out or banned user can stay signed in until the cache expires. Create the configuration with `--caching-disabled`; see [deployment.md](deployment.md).
- **TiDB must run in UTC.** Timestamps are written and read as UTC. This is the default of TiDB Cloud (`time_zone = SYSTEM`, UTC).

Password hashing is CPU-heavy; see the CPU note in [deployment.md](deployment.md).

## Interfaces

`AuthenticationProvider` (port), `AuthenticationService`, `SessionService`, `PermissionService` and `AuthorizationService` live in `src/core`.
