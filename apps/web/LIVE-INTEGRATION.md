# LifeTask live integration — 18 December 2026

**Local checks passed. External providers and deployed infrastructure are unverified.**

## Reproduce

Use Node 24 from the repository root. Run these commands sequentially: the disposable API, web preview and MCP Worker share loopback ports 18879, 18878 and 18877. Each invocation uses new temporary SQLite, storage and Worker state, not an existing workspace.

```sh
npm ci
npx playwright install --with-deps chromium
npm run test:browser
npm run test:live
npm run test:live -- --compact
npm run test:load
```

`CHROMIUM_PATH` optionally points to an existing Chromium executable. The browser script uses Playwright directly against the built SvelteKit preview and the real API via Vite's same-origin proxy. No `page.route` or response fixtures. The separate Playwright screenshot specs still use fixtures and are not evidence of real backend behavior. The new commands are wired into `.github/workflows/ci.yml`. The local run does not certify hosted GitHub Actions execution.

## What passed locally

| Surface | Observed behavior |
|---|---|
| Authentication | Registered, checked server session, signed out, verified null session, signed in again. Forced the disposable session expiry timestamp into the past; reloading a protected page redirected to sign-in and returned a null session. |
| Task workflow | Area and task creation and edits, subtask creation/completion/deletion, task completion, successor creation, deletion. Daily persisted across reload; changing to weekly produced March 17 from March 10. |
| Interoperability | MCP read the browser-created task. A task created by MCP appeared after browser reload and could be deleted in the UI. |
| Browser CRUD | Goals, habits, notes, journal entries, contacts, time blocks, notebooks, journal templates. The habit log was also checked through the API. |
| Other actions | Mood check-in, preferences save, calendar connection registration/removal (no external fetch), personal token creation/revocation, quick note save and promotion. These are targeted workflows, not exhaustive feature permutations. |
| Offline and simultaneous editing | Two separately signed-in Chromium contexts. First edited an existing quick note offline; server retained old data. Online manual retry succeeded. Second submitted a stale revision, received HTTP 409 and retained its draft in memory. Reload fetched the first session's update. No durable offline queue or automatic merging was tested. |
| Vault and sync API | Test-only WebCrypto code created a wrapped private key, submitted encrypted data and synced a change. Another session rejected an incorrect password and decrypted the change with both password unlock and separate recovery material. This validates the storage contract, not a production vault implementation. |
| MCP | All 82 full tools and all 39 compact tools. See [individual report](../mcp-worker/MCP-coverage.md). |
| Regression checks | 308 API, 2 MCP Worker and 6 MCP Core tests; 6 separate Playwright specs. Type checks, lint, Svelte diagnostics and OpenAPI/documentation checks passed. |

## Local contention probe

Node 24.24.0, SQLite, loopback. Three separately authenticated accounts, ten batches of 12 simultaneous requests, 30 note writes and 90 reads. The test verifies owner and content on responses and ten distinct titles per account afterward. No failed requests. One isolated run: **18.8 ms median, 40.5 ms p95, 348 requests/s**. Sign-up and final verification are excluded. These numbers are not capacity estimates or production latency targets. The harness increases the local API rate limit to accommodate integration traffic.

## Remaining release checks

- No production vault setup, unlock or recovery screen exists. The test fixture is not shipped as application cryptography. Normal forms still send unencrypted data; do not claim end-to-end encryption based on this test.
- Repeat conflict tests on remote databases and D1. D1 batches writes and cannot return an affected-row count to the interactive controller before commit. A concurrent conditional write may not report a conflict as it does on interactive SQL providers.
- The real browser run is desktop Chromium. Validate other engines, mobile with real data, persistence across offline restarts, longer load tests and real third-party feeds separately.
- No live provider credentials were available. Run **External provider integration** manually on a trusted revision, using the protected `integration` GitHub environment. Configure `TEST_COCKROACHDB_URL`, `TEST_TIDB_URL`, `TEST_S3_ENDPOINT`, `TEST_S3_BUCKET`, `TEST_S3_ACCESS_KEY_ID`, `TEST_S3_SECRET_ACCESS_KEY` and optionally `TEST_S3_REGION`. Use dedicated test resources only: the SQL tests create and drop scratch databases, and the storage probe uploads, downloads, presigns and deletes an object. The workflow fails early for missing required settings. The optional email test is not configured. S3 compatibility does not verify deployed R2 bindings.
