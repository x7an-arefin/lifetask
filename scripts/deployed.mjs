// Read-only health and authentication probes. Never dispatch a mutation to a hosted account.
import assert from 'node:assert/strict'
const origin = (name) => {
  const url = new URL(process.env[name])
  assert(
    url.protocol === 'https:' && !url.username && !url.password && url.href === url.origin + '/',
    `${name} must be an HTTPS origin`,
  )
  return url.origin
}
const api = origin('TEST_API_ORIGIN'),
  mcp = origin('TEST_MCP_ORIGIN')
async function probe(path, status = 200) {
  const response = await fetch(path, { redirect: 'error', signal: AbortSignal.timeout(15000) })
  assert.equal(response.status, status, new URL(path).pathname)
  return response
}
await probe(api + '/health/live')
await probe(api + '/health/ready')
await probe(api + '/tasks', 401)
const health = await (await probe(mcp + '/healthz')).json()
assert(health.ok && health.oauth && health.hasInternalSecret && health.hasKvBinding)
const metadata = await (await probe(mcp + '/.well-known/oauth-authorization-server')).json()
assert.equal(new URL(metadata.token_endpoint).origin, mcp)
await probe(mcp + '/mcp', 401)
console.log('Deployed API readiness, MCP metadata and auth challenges OK')
