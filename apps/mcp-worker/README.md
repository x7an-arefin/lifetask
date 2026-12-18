# `@lifetask/mcp-worker`

Unified remote MCP server and OAuth 2.1 Authorization Server for **LifeTask** on Cloudflare Workers (`apps/mcp-worker`).

This single Worker deployment handles:
- `GET /.well-known/oauth-protected-resource/mcp` and `GET /.well-known/oauth-authorization-server` (and OpenID metadata)
- `POST /oauth/register` (Dynamic Client Registration) + Client ID Metadata Documents (CIMD)
- `GET /authorize` and `POST /authorize` (Sign in, Sign up with starter workspace seeding, and OAuth consent UI)
- `POST /oauth/token` (issuance, refresh and revocation; use the discovery document’s `revocation_endpoint`) (OAuth 2.1 Authorization Code + PKCE token lifecycle backed by `OAUTH_KV`)
- `GET / POST / DELETE /mcp` (Streamable HTTP MCP endpoint supporting `full` and `?toolset=compact` modes, plus static PAT Bearer auth via `MCP_API_TOKEN`)
- `GET /healthz` (Liveness & configuration check)
- Hourly cron (`scheduled`) calling `oauthProvider.purgeExpiredData`

## Local Development

1. Configure `apps/api/.dev.vars` and `apps/mcp-worker/.dev.vars` with matching `INTERNAL_MCP_SECRET` (32+ chars):
   ```dotenv
   INTERNAL_MCP_SECRET=dev-internal-mcp-secret-change-me-32-chars-minimum
   LIFETASK_API_URL=http://localhost:8789
   MCP_API_TOKEN=optional-static-bearer-pat-for-headless-clients
   ```
2. Start the LifeTask API on port `8789`:
   ```bash
   npm run dev --workspace lifetask-api -- --port 8789
   ```
3. Start the unified MCP + OAuth Worker on port `8787`:
   ```bash
   npm run dev --workspace @lifetask/mcp-worker
   ```

## Production Setup Checklist

1. Create a KV namespace for `OAUTH_KV` and update `id` in `apps/mcp-worker/wrangler.jsonc`:
   ```bash
   npx wrangler kv namespace create OAUTH_KV
   ```
2. Set `MCP_SERVER_URL`, `ALLOWED_HOSTNAMES`, and `LIFETASK_API_URL` in `apps/mcp-worker/wrangler.jsonc` to your deployed hostnames.
3. Upload matching `INTERNAL_MCP_SECRET` to both Workers:
   ```bash
   npx wrangler secret put INTERNAL_MCP_SECRET --config apps/api/wrangler.jsonc
   npx wrangler secret put INTERNAL_MCP_SECRET --config apps/mcp-worker/wrangler.jsonc
   ```
4. Deploy:
   ```bash
   npm run mcp:worker:deploy
   ```

## Live integration testing

See the [per-tool coverage report](MCP-coverage.md) for full and compact test commands, scope checks and results.
