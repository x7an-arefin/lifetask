# lifetask-api

A standalone, privacy-first REST API for **LifeTask**, built with [HonestJS](https://honestjs.dev) on [Hono](https://hono.dev) and generated with BackendForge (`honestjs-hono-rest`). It runs on Node.js (`>=22.19.0`) and Cloudflare Workers with zero runtime dependency on BackendForge or MCP.

> HonestJS is pre-1.0 and its API may change between minor versions. This project pins the exact tested version and ships a compatibility test (`tests/framework`). Review that test before upgrading.

## Domain Coverage

### CRUD & Search Resources (26)
- **Tasks**: `areas`, `goals`, `tasks`, `task-subtasks`, `focus-sessions`
- **Calendar & Quick Note**: `calendar-connections`, `calendar-events`, `time-blocks`, `quick-notes`
- **Habits & Mood**: `habit-groups`, `habits`, `habit-logs`, `emotion-presets` (public-read, 72 seeded presets), `wellbeing-checkins`
- **Notes**: `notebooks`, `notes`, `public-notes`
- **Journal**: `journal-entries`, `journal-templates`
- **People (Personal CRM)**: `contacts`, `contact-memories`
- **Platform, Vault & Sync**: `access-tokens`, `user-preferences`, `user-vaults`, `sync-changes`, `sync-devices`

### Custom Lifecycle Features (8 features, 44 routes)
- **`/task-workflows`** (13): `GET prioritized` (age+priority ranking, WIP warning), `GET next`, `GET logbook`, `GET goals/:id/progress`, `POST tasks/:id/{complete,defer,duplicate}`, `POST surface-due`, `POST areas/:id/switch-workflow`, `POST goals/:id/delete`, `POST focus/{start,:id/cancel,:id/complete}`.
- **`/daily-planner`** (3): `GET day` (events, time blocks, smart `nextHabit`), `POST quick-note/promote`, `POST events/:id/meeting-note`.
- **`/habit-analytics`** (4): `POST habits/:id/track` (delta/undo/skip, streak recalculation, time-block sync), `GET matrix`, `POST wellbeing/upsert`, `GET wellbeing/summary` (11 timeframes + `none`).
- **`/journal-insights`** (3): `GET stats`, `POST entries/today` (default template + synced wellbeing), `GET memories`.
- **`/crm-actions`** (3): `GET overdue`, `POST contacts/:id/reconnect`, `GET upcoming-birthdays`.
- **`/shared-notes`** (4): `POST publish`, `POST from-template`, `POST :id/revoke`, `GET :slug` (unlisted anonymous read).
- **`/workspace-sync`** (6): `GET overview`, `GET search` (unencrypted rows only), `POST push` / `GET pull` (monotonic encrypted deltas), `GET export` (redacts `pin_hash`, `token_hash`, `journal_pin_hash`, `contacts_pin_hash`, `encrypted_private_key`, `encrypted_private_key_nonce`), `POST vault/reset`.
- **`/integrations`** (8): `POST tokens` (returns raw `lt_...` token once; stores SHA-256 hash), `POST tokens/:id/revoke`, and scoped one-way Bearer-token ingest: `GET ingest/vault-key` (public key only) and `POST ingest/{tasks,notes,journal,habits,contacts}` (deduplicating tasks/notes/journal/contacts by `(ownerId, source, sourceId)`).

### Security & Pragmatic E2EE
- Human-readable fields support client-side NaCl encryption (`isEncrypted` + `encryptionNonce`), while structural metadata (status, priority, dates, scores, streaks, cadences) stays queryable.
- All user-owned routes enforce Better Auth session cookies and strict `owner_id` scoping (returning `404` on cross-user access).
- Issue automation tokens exclusively via `POST /integrations/tokens` so raw `lt_...` tokens are generated with CSPRNG entropy and only SHA-256 hashes are persisted.
- `/integrations/ingest/*` uses `Authorization: Bearer lt_...` verified in constant time with scope, revocation, and expiry checks, plus `last_used_at` updates.

## Quick start

```bash
cp .env.example .env            # replace placeholder secrets (never commit .env)
npm ci
npm run build
node --env-file=.env scripts/migrate.mjs up
node --env-file=.env --import tsx scripts/seed.ts
node --env-file=.env dist/main.js
```

Required secrets in development:
- `BETTER_AUTH_SECRET` (at least 32 random characters; placeholder `replace-with*` values are rejected)
- `STORAGE_SIGNING_SECRET` (at least 24 random characters when `STORAGE_PROVIDER=local`)

Open:
- `http://localhost:3000/swagger` — interactive Swagger UI (loads assets from jsDelivr)
- `http://localhost:3000/docs` — self-contained API reference
- `http://localhost:3000/openapi.json` — OpenAPI 3.1.0 specification
- `http://localhost:3000/health/live` and `/health/ready` — liveness and dependency readiness

## Provider Switching (Staging & Production)

`staging` and `production` fail closed: set `APP_URL` to `https://...`, list explicit browser origins in `CORS_ORIGINS`, and switch off dev-only providers:
- **Database** (`DATABASE_PROVIDER`): `sqlite` (dev/test) → `cockroachdb`, `tidb`, `tidb-serverless` (set `DATABASE_URL`), or `d1` (Workers binding `DB`). 28 versioned migrations exist for `sqlite`, `cockroachdb`, and `tidb`.
- **Auth** (`AUTH_PROVIDER`): `better-auth` (keep `AUTH_ALLOW_MOCK=false`).
- **Email** (`EMAIL_PROVIDER`): `console` (dev) → `plunk` (`EMAIL_FROM`, `PLUNK_API_KEY`, `PLUNK_WEBHOOK_SECRET`) or `disabled`.
- **Storage** (`STORAGE_PROVIDER`): `local` (dev) → `b2` or `r2` (`STORAGE_BUCKET`, `STORAGE_ENDPOINT`, `STORAGE_REGION`, `STORAGE_ACCESS_KEY_ID`, `STORAGE_SECRET_ACCESS_KEY`, or Workers `STORAGE` binding).
- **Monitoring** (`MONITORING_PROVIDER`): `none` → `otlp` or `newrelic`.

## Scripts

| Script | Purpose |
|---|---|
| `npm run build` | Generate OpenAPI from annotations (swagger-jsdoc), then compile with `tsc` |
| `npm start` | Run the compiled Node.js server |
| `npm run dev` | Build and run in watch mode |
| `npm run typecheck` / `npm run lint` | Static type and ESLint checks |
| `npm test` | Unit and mock-integration tests (no external credentials needed) |
| `npm run test:integration` | Real-provider tests (skipped per provider unless credentials are set) |
| `npm run openapi:generate` / `docs:generate` | Regenerate `openapi/openapi.json`, `src/generated/openapi.ts`, and `docs/api.md` |
| `npm run docs:validate` / `docs:check` | Validate OpenAPI, route parity, docs files, and environment variable coverage |
| `npm run db:migrate` / `db:status` | Apply or inspect versioned migrations (never run automatically at startup) |
| `npm run seed` | Seed deterministic data (including 72 `emotion-presets`; refuses production/`:memory:`/`d1`) |
| `npm run outbox:process` | Drain the transactional email outbox |
| `npm run worker:build` / `worker:deploy` | Build or deploy for Cloudflare Workers |

Further reading: [architecture](docs/architecture.md), [API](docs/api.md), [database](docs/database.md), [integrations](docs/integrations.md), [authentication](docs/authentication.md), [deployment](docs/deployment.md), [environment variables](docs/environment-variables.md), [development](docs/development.md).
