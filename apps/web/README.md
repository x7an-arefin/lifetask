# LifeTask Web

SvelteKit 2 and Svelte 5 frontend for the LifeTask API. The UI calls the API through same-origin paths; Vite proxies API requests to `LIFETASK_API_URL` and forwards the configured trusted origin.

## Local development

1. Configure and start `apps/api` using the API development guide. For a local SQLite database, apply migrations with `npm run db:migrate --workspace lifetask-api`.
2. Copy `.env.example` to `.env` when the API is not at `http://127.0.0.1:3000` or the trusted app origin differs from `http://localhost:5173`.
3. Start the web workspace with `npm run web:dev` from the repository root.
4. Open `/signin`, create an account, then add an Area before creating Tasks or Goals.

For a deployed frontend, configure an equivalent same-origin reverse proxy for the API paths and set the API `APP_URL` and `CORS_ORIGINS` to the deployed application origin. Keep the API session cookie HTTP-only and do not put credentials in browser storage.

Available workspaces include Tasks and focus sessions, Areas, Goals, Habits, Calendar time blocks, Journal, Notes, People, Mood check-ins, Quick Note, account sign-in/sign-up, settings, and workspace export. Records are loaded and mutated through the API's authenticated session endpoints.
