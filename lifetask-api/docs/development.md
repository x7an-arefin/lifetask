# Development

## Requirements

Node.js 22.19 or newer (24 LTS recommended) and npm.

## Daily loop

```bash
npm run typecheck
npm test
npm run lint
npm run docs:check
```

Tests use an in-memory SQLite database, mock authentication (enabled only by the explicit test switch) and local storage in a temporary directory. No network access or credentials are required.

## Tests against real databases

`npm run test:integration` runs the tests in `tests/integration/`. Each group runs only when its variable is set:

| Variable | Example | What runs |
|---|---|---|
| `TEST_COCKROACHDB_URL` | `postgresql://root@127.0.0.1:26257/defaultdb?sslmode=disable` | the adapter, the migrations and Better Auth: through the Node.js pool, through the per-request pools used on Workers, and through a Hyperdrive binding |
| `TEST_TIDB_URL` | `mysql://root@127.0.0.1:4000/test` | the same through `mysql2`, and through the serverless HTTP driver |
| `TEST_PLUNK_*`, `TEST_S3_*` | see `tests/integration/providers.test.ts` | Plunk and S3-compatible storage |

Every run creates its own databases on the server and drops them when it ends, so the account must be allowed to create and drop databases. Use a development server, never a production cluster:

```bash
cockroach start-single-node --insecure --listen-addr=127.0.0.1:26257
tiup playground
```

The serverless driver speaks HTTPS to an endpoint that only TiDB Cloud provides. The tests put a small stand-in for that endpoint (`tests/support/tidb-gateway.ts`) in front of the TiDB server, so they exercise the real driver and real SQL, but not the TiDB Cloud endpoint itself.

## Adding a feature

A feature lives in `src/features/<name>/` and always has three lifecycle files:

- `<name>.pre.ts` – input validation, no side effects
- `<name>.controller.ts` – the HonestJS controller and the CONTROLLER phase functions; every route calls `this.lifecycle.handle(...)`
- `<name>.post.ts` – response shaping, outbox messages and the failure handler

plus `<name>.schemas.ts`, `<name>.repository.ts`, `<name>.module.ts`, a migration per dialect and a test in `tests/features/`. Register the module in `src/features/index.ts` and its permissions in `src/features/permissions.ts`. BackendForge's `add_feature` tool performs all of these steps. Use `scaffold_lifecycle_feature` for custom non-CRUD GET or POST endpoints; it registers a module, schemas, lifecycle files, OpenAPI annotations and tests without creating a table. Its initial controller returns a scaffold response, not domain logic.

## Rules enforced by review and tooling

- Source files contain no comments except `@openapi` blocks.
- Features never import from `src/infrastructure` or a provider SDK.
- Every route has an `@openapi` annotation; `npm run docs:check` fails otherwise.
- Do not enable an ESLint rule that rewrites imports to `import type` for injected classes: HonestJS reads constructor types from decorator metadata at runtime.
- Dependencies are pinned to exact versions and the lockfile is committed.

## Dependency overrides

`package.json` overrides two transitive development dependencies:

| Package | Forced version | Reason |
|---|---|---|
| `glob` | 14.0.6 | `swagger-jsdoc` 6.3.0 pins `glob` 11.1.0, which is covered by advisory GHSA-3g3m-2fjr-6pw4 |
| `minimatch` | 11.0.8 | `eslint` and `typescript-eslint` depend on `minimatch` 10, which is covered by advisory GHSA-g3hv-75wg-m249 |

Both are build-time tools that only see this project's own file patterns. With the overrides `npm audit` reports no findings (checked 2026-11-13), and linting, the OpenAPI build and the tests pass. The tools do not declare support for these major versions, so remove an override as soon as the tool that needs it depends on a fixed release itself.

## Catalogs and initial data

CRUD specs accept `access: "public-read"`, `lookupBy` pointing to a required unique string, and `enableSearch` with `searchFields`, `facetFields` and `sortFields`. Private access remains the default. Public reads never relax owner/admin checks on writes. Natural keys and UUIDs share the GET detail route; mutations still use UUIDs.

Search uses portable substring matching, not a provider-specific full-text index. String facets count the filtered result set and return at most 100 values per facet. Extend the repository for stemming, relevance ranking or large-catalog indexing.

`generate_seed_script` generates `scripts/seed.ts` and adds `npm run seed`. Apply migrations, then run the script. It loads `.env` from the project directory without overriding existing environment variables, and refuses an in-memory SQLite target. It uses deterministic ids and skips existing ids; it does not update existing data or create authentication users. Assign `ownerId` to an existing user for private seeded data. Production execution and D1 are refused. Do not put credentials or personal data in seed files.

Local `.env` files are allowed when Git confirms they are ignored and untracked. Tracked files fail validation even when `.gitignore` matches them. If Git status cannot be inspected, validation reports `NOT RUN` for that check instead of claiming the file is safe.
