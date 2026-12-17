# LifeTask E2E verification

This guide captures the current browser-test coverage and its screenshots. It is deliberately honest about scope: the provided product brief describes a much larger product than the current implementation. These tests verify the web application's authentication entry points and protected-route behavior; they do **not** certify that every listed feature is implemented.

## Run

From the repository root:

```sh
npx playwright install chromium
npm run test:e2e --workspace lifetask-web
```

The Playwright config starts the Vite development server automatically. Screenshots are written under `apps/web/test-results/screenshots/` (Playwright output, not checked in). Failure screenshots and traces are also retained in `apps/web/test-results/`; the HTML report is written to `apps/web/playwright-report/`.

## Browser checks and screenshots

| Check | Expected result | Screenshot |
|---|---|---|
| Sign-in screen | Branding, email/password fields and sign-in action render | `test-results/screenshots/sign-in.png` |
| Sign-up mode | Mode switch shows name field, fresh-start heading and 12-character password minimum | `test-results/screenshots/sign-up.png` |
| Invalid credentials | API error appears while entered email remains populated | `test-results/screenshots/sign-in-error.png` |
| Protected task route | Unauthenticated visitor is sent to `/signin` | `test-results/screenshots/protected-route-redirect.png` |

### Current implementation boundary

The repository contains routed pages for Tasks, Calendar, Habits, Journal, Notes, People, Settings and related areas, but route presence alone is not evidence that the complete master specification works end-to-end. In particular, no authenticated E2E fixture, seeded test account, or test API deployment is configured here. Calendar-provider OAuth, cross-device sync, encryption/recovery, every task workflow, detailed habit/mood behavior, notes/templates/sharing, journal/PIN, relationship CRM, and API/export integrations therefore remain outside this suite and must not be represented as passing based on these smoke tests.

The next meaningful coverage step is to provide a deterministic local API/test database and a test-only account fixture, then add isolated CRUD and workflow tests per module. Never use production credentials or real personal data in browser tests.

## Current verification status

- Automated checks defined: 3 browser tests.
- Expected screenshots on a successful run: 4.
- `npm run check --workspace lifetask-web`: passed (0 errors, 0 warnings).
- E2E execution in this environment: **blocked** because the Playwright Chromium binary could not be downloaded (network connection to `cdn.playwright.dev` reset). Tests did not run and no screenshots have been produced yet. Install Chromium and rerun the command above to generate the linked screenshot artifacts.
- Full product acceptance: **not yet verified**; run the suite and expand it against implemented functionality before claiming the master plan is complete.
