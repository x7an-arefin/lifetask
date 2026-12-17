# Architecture

## Layers

- **`src/core`** owns everything that is independent of a vendor: the lifecycle engine, the ports (abstract classes) that describe external dependencies, configuration validation, HTTP middleware, health reporting and resilience primitives.
- **`src/infrastructure`** implements the ports. Provider SDKs are imported only here. `providers.ts` selects adapters once at start-up from validated environment variables and registers them in the HonestJS dependency-injection container under their port tokens.
- **`src/features`** contains business features. A feature imports from `src/core` and `src/shared` only; it never imports an adapter or an SDK.
- **`src/shared`** holds small pure helpers.

HonestJS provides modules, controllers, services, constructor injection, middleware and filters. The application is bootstrapped with `Application.create(AppModule, options)` and the underlying Hono app is exported for `@hono/node-server` and for the Workers `fetch` handler.

## Request lifecycle

Every feature route calls the central `LifecycleOrchestrator`. The order is fixed:

1. **Security** – resolve the session and check the permission declared by the operation.
2. **PRE** (`<feature>.pre.ts`) – validate and normalise input. PRE receives a read-only database executor; a write attempt fails the request.
3. **Unit of work** – for `mode: 'write'` a transaction is opened. `mode: 'read'` operations skip it and get a read-only executor.
4. **CONTROLLER** (`<feature>.controller.ts`) – business logic using the transaction.
5. **POST** (`<feature>.post.ts`) – shape the response and enqueue outbox messages in the same transaction.
6. **Commit** – retried by the database adapter on serialization failures. A retry repeats only database work.
7. **Post-commit dispatch** – blocking deferred effects (for example object storage writes) run first, then the outbox is handed to the dispatcher without blocking the response.
8. **Response** – `{ "data": ... }` or `{ "error": ... }`.

On any failure before commit the transaction is rolled back, `post.onFailure` runs exactly once, and the original error is preserved. A failure in a blocking post-commit effect returns a `dispatch` failure with `committed: true`: the row is written and the response says so. Provider network calls never happen before commit. `tests/lifecycle/orchestrator.test.ts` proves each rule.

Platform endpoints (`/health/*`, `/openapi.json`, `/docs`, `/swagger`, `/api/auth/*`) carry no business logic and are served by `src/core/platform`.

## Dependency classes

| Dependency | Class | Effect when unhealthy |
|---|---|---|
| Database | critical | `/health/ready` returns 503 |
| Authentication, storage, email | feature-dependent | readiness reports `degraded`; affected routes fail with a retryable error |
| Monitoring | optional | never affects requests |

Outbound calls use timeouts, bounded retries with exponential backoff and jitter, and a circuit breaker for email delivery.

## Known limits

- HonestJS is pre-1.0; see the README note.
- On Cloudflare Workers the project is built with `tsc` first because HonestJS dependency injection needs `emitDecoratorMetadata`, which esbuild does not emit.
- D1 has no interactive transactions. The D1 adapter queues the writes of a unit of work and commits them in one atomic `batch()`; reads inside the unit see committed data only and queued writes report `rowCount: -1`.
- The in-memory rate limiter is per process or per isolate. Put an edge rate limit in front of production deployments.
