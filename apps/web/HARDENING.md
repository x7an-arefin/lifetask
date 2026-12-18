# Vault rollout and restore checks — 2026-12-18

Status: opt-in pilot, not a production sign-off. Use HTTPS. Start with a new account. In Settings set up the vault and store the recovery key separately. Test unlock after reload before entering important data. Recovery replaces the wrappers, not the data key; it cannot revoke access to old snapshots. Neither support nor a database backup can recover both lost credentials.

## Protection boundary

The field list in `src/lib/core/vault/vault.svelte.ts` is the coverage contract. New mapped web writes use AES-256-GCM with a fresh IV and field-name authentication, not record-level substitution protection. PBKDF2-SHA256 (600,000 iterations) protects the data key. Existing plaintext, files, metadata, other clients and arbitrary API/MCP writes are outside this boundary. Do not rely on legacy PIN flags. Lock gates the UI, not the API session, and does not guarantee memory erasure or protect against same-origin malicious scripts. Check ciphertext expansion against server limits before rollout.

Cached reads require an unlocked session. Review Pending changes after reconnecting, compare with the current record and apply or discard. Check for duplicates before retrying interrupted creates. Versioned direct PATCH/DELETE requests are checked in the write transaction. This does not protect unversioned clients, workflow POSTs or edits without a known base. Browser storage can be evicted; do not clear site data or change profiles with pending edits. Unsynced changes are not in server backups.

## Restore drill

1. Drain writes, reconcile pending edits and record the build and migration versions. Back up the complete database including `user_vaults` with a consistent snapshot (SQLite online backup, not a live copy of the main file alone). Separately snapshot object storage and inventory checksums. Encrypt and restrict backups; keep recovery credentials separate.
2. Restore into isolated storage with outbound jobs disabled. Verify SQLite `PRAGMA integrity_check` returns `ok` and `PRAGMA foreign_key_check` returns no rows. Compare record counts and object hashes. Before migration 0127 run `SELECT owner_id, COUNT(*) FROM user_vaults GROUP BY owner_id HAVING COUNT(*) > 1`; stop on duplicates and identify all keys needed before consolidation. Never blindly delete wrapped keys. Apply outstanding migrations in order, including 0126 and 0127, and 0128_version_guard.sql for SQLite/D1. Deploy the API before the web client.
3. Start the matching API against the restored copy. Verify login, unlock, representative decrypted records, object downloads and account isolation. Record recovery time and data loss window. Keep the original untouched until checks pass; roll back database and objects together if they fail.

## Evidence and remaining gates

After building API, MCP core and web, run `node scripts/live-test.mjs --browser --vault` then repeat with `--mobile`. Chromium passed browser restart, offline note conflict, SQLite backup integrity and restored API decryption. Desktop checked marker absence in eight record types. This is not a physical reboot, exhaustive plaintext audit or object restore. `npm run test:bindings` exercises local D1/R2 only. `node scripts/live-test.mjs --load --sustained` ran 28,104 authenticated local requests in 60 seconds at concurrency 12 with raised test limits (p95 35.1 ms).

Before production: verify real provider backups and restores, run the providers workflow with staging secrets, test deployed Workers and remote migrations, repeat load in authorized staging, run Firefox/WebKit and physical device restart tests, and audit all write paths and conflict races. Do not treat skipped provider tests as passes.

## Existing-data pilot

Pause other clients, revoke public links, resolve pending edits and verify a backup. In Settings unlock the vault and choose **Scan existing records**. This reads raw pages of 100 and checks the server capability header. The scan is not a write. **Encrypt existing records** rescans, patches only eligible owner records, and reads each back to verify decryption. A lock, changed record, invalid envelope, size limit, network or rate-limit failure can interrupt the operation. Previously committed records remain encrypted; rescan to resume. A skipped record needs manual review, not a forced rewrite. Check that the final scan reports zero eligible and zero unsupported records. This does not erase prior versions in logs, backups, exports or SQLite free pages.

The migration covers 18 collections: areas, goals, tasks, task subtasks, habits, habit groups, habit logs, wellbeing checkins, notes, quick notes, notebooks, journal entries, journal templates, contacts, contact memories, calendar events, calendar connections and time blocks. Only mapped fields are included. Calendar feeds stored as ciphertext are not usable by server-side fetchers. Encrypted emotion data cannot be aggregated as plaintext by the server.

The Chromium pilot migrated a legacy habit group, verified a repeat scan and raced two conditional updates (200/409) followed by a stale delete (409). Miniflare also exercised a competing write between read and batch commit. Neither proves coverage of every field, legacy format or database engine.

## Independent review and device handoff — not yet executed

- Assign a reviewer who did not implement the changes. Record the commit, reviewer, scope, findings and retest evidence. Review `src/lib/core/vault`, the protected layout, direct fetches outside `apiRequest`, API lifecycle/version checks and D1 rollback. Test field substitution, old-wrapper replay, vault deletion, account switching, compromised scripts, ciphertext limits, cached responses and privileged list access. Verify secrets do not appear in logs, telemetry or exports. Use synthetic canaries only.
- On physical iOS Safari and Android Chrome, use HTTPS staging and a disposable account. Record device/OS/browser/build. Create a note, switch to airplane mode, edit and confirm the pending count. Force-stop and reboot. Edit the same note on a second device. Reconnect, sign in, unlock and verify both versions in review. Test discard and apply separately, verify exactly one server update and confirm after a second restart. Test background idle lock and account switching. Do not record credentials or recovery codes.
- For hosted verification, configure the GitHub `integration` environment using the names in `.github/workflows/providers.yml`. Use isolated databases and bucket, never production. Run the published workflow and retain run IDs. Its HTTPS checks are probes, not an authenticated end-to-end deployment test. Separately test staged D1 migrations, R2 round-trip, Worker OAuth and restore against isolated resources before release.
