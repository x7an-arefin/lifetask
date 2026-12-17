# AGENTS

How to change this generated backend without breaking its contracts.

## Map

| Task | File |
|---|---|
| Add or change a feature's validation | `src/features/<name>/<name>.pre.ts` and `<name>.schemas.ts` |
| Add business logic or an endpoint | `src/features/<name>/<name>.controller.ts` |
| Shape a response or queue an email | `src/features/<name>/<name>.post.ts` |
| Change a query | `src/features/<name>/<name>.repository.ts` |
| Add a table or column | `migrations/<dialect>/` for sqlite, cockroachdb and tidb |
| Add a provider | `src/infrastructure/` plus `src/infrastructure/providers.ts`; the port lives in `src/core/ports/` |
| Change the request lifecycle | `src/core/lifecycle/` (orchestrator and types) |
| Document an endpoint | the `@openapi` block directly above the controller method |

## Layers

A file may import only from its own layer and the layers below it.

| Layer | May import |
|---|---|
| `src/shared` | `shared`, `zod` |
| `src/core` | `core`, `shared`, `generated`, `honestjs`, `hono`, `zod` |
| `src/features/<name>` | `core`, `shared`, `honestjs`, `hono`, `zod` — never another feature |
| `src/features/index.ts` | features, `core`, `shared` |
| `src/infrastructure` | `infrastructure`, `core`, `shared`, `registry`, any provider SDK |
| `src/jobs` | `jobs`, `infrastructure`, `core`, `shared`, `registry` |
| `src/main.ts`, `src/app.ts` | everything except provider SDKs |

Provider SDKs and `node:*` modules belong in `src/infrastructure`. `validate_project` in the MCP server enforces the same table.

## Lifecycle rules

Every feature route calls the orchestrator. The order is security, PRE, unit of work, CONTROLLER, POST, commit, post-commit dispatch.

- PRE validates and normalises only. It receives a read-only executor; writes and CTE writes are rejected at runtime.
- CONTROLLER is the only place that changes data.
- POST shapes the response and may enqueue outbox messages inside the same transaction.
- A failure before commit rolls back. A blocking post-commit effect that fails returns `committed: true`; do not pretend the write did not happen.
- Never open a transaction in a feature; the orchestrator owns it.

## Rules

1. Source files contain no comments except `@openapi` blocks.
2. Only `src/infrastructure` imports provider SDKs, `node:*` or `cloudflare:*`.
3. Features never import each other. Share code through `src/shared` or a `core` port.
4. Every route needs an `@openapi` block; `docs:check` fails otherwise.
5. Schema changes need a migration for every dialect you support; never edit an applied migration.
6. Keep the response envelope `{ data }` / `{ error }` and the existing error codes.

## Checks

```bash
npm run typecheck
npm run lint
npm test
npm run docs:check
npm run db:migrate   # apply new migrations locally before testing
```

`npm run test:integration` runs against a real database when one is configured. CI runs these on every push.
