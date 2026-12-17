import http from 'node:http'
import { describe, expect, it } from 'vitest'
import type { HttpFetcher } from '@lifetask/mcp-core'
import { buildMcpWorker } from '../src/index.js'
import type { WorkerEnv } from '../src/env.js'
import { detectInsufficientScopeForMcpRequest } from '../src/step-up.js'

function createInMemoryKv(): KVNamespace {
  const store = new Map<string, string>()
  return {
    async get(key: string, options?: string | { type?: string }) {
      const raw = store.get(key) ?? null
      if (raw === null) return null
      const kind = typeof options === 'string' ? options : options?.type
      if (kind === 'json') return JSON.parse(raw)
      return raw
    },
    async put(key: string, value: string | ArrayBuffer | ArrayBufferView) {
      const serialized = typeof value === 'string' ? value : new TextDecoder().decode(value)
      store.set(key, serialized)
    },
    async delete(key: string) {
      store.delete(key)
    },
    async list(options?: { prefix?: string; limit?: number; cursor?: string }) {
      const prefix = options?.prefix ?? ''
      const keys = Array.from(store.keys())
        .filter((k) => k.startsWith(prefix))
        .map((name) => ({ name }))
      return {
        keys,
        list_complete: true,
        cacheStatus: null
      }
    }
  } as unknown as KVNamespace
}

function createExecCtx(): ExecutionContext {
  const pending: Promise<unknown>[] = []
  return {
    waitUntil(promise: Promise<unknown>) {
      pending.push(promise)
    },
    passThroughOnException() {}
  } as unknown as ExecutionContext
}

async function startWorkerHttpServer(
  handler: (request: Request, port: number) => Promise<Response>
): Promise<{ origin: string; close: () => Promise<void> }> {
  let boundPort = 0
  const server = http.createServer(async (req, res) => {
    try {
      const chunks: Buffer[] = []
      for await (const chunk of req) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
      }
      const bodyBuffer = chunks.length > 0 ? Buffer.concat(chunks) : undefined
      const headers = new Headers()
      for (const [key, value] of Object.entries(req.headers)) {
        if (Array.isArray(value)) {
          for (const item of value) headers.append(key, item)
        } else if (value !== undefined) {
          headers.set(key, value)
        }
      }
      const url = `http://127.0.0.1:${boundPort}${req.url ?? '/'}`
      const method = req.method ?? 'GET'
      const webReq = new Request(url, {
        method,
        headers,
        ...(bodyBuffer && method !== 'GET' && method !== 'HEAD' ? { body: new Uint8Array(bodyBuffer) } : {})
      })
      const webRes = await handler(webReq, boundPort)
      res.statusCode = webRes.status
      webRes.headers.forEach((value, key) => {
        res.setHeader(key, value)
      })
      const out = Buffer.from(await webRes.arrayBuffer())
      res.end(out)
    } catch (err) {
      res.statusCode = 500
      res.end(err instanceof Error ? err.message : 'Internal test bridge error')
    }
  })

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address()
      boundPort = typeof addr === 'object' && addr ? addr.port : 0
      resolve()
    })
  })

  return {
    origin: `http://127.0.0.1:${boundPort}`,
    close: () => new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())))
  }
}

describe('Unified @lifetask/mcp-worker OAuth + Step-up + MCP', () => {
  it('detects insufficient scopes cleanly on tools/call and resources/read JSON-RPC payloads', async () => {
    const reqWriteTool = new Request('http://localhost:8787/mcp', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'create_task', arguments: { title: 'Test' } }
      })
    })
    const stepUp = await detectInsufficientScopeForMcpRequest(reqWriteTool, ['lifetask:read'])
    expect(stepUp).toEqual({
      requiredScopes: ['lifetask:read', 'lifetask:write'],
      description: 'Additional permission required: lifetask:write'
    })

    const reqReadTool = new Request('http://localhost:8787/mcp', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: { name: 'get_workspace_context', arguments: {} }
      })
    })
    expect(await detectInsufficientScopeForMcpRequest(reqReadTool, ['lifetask:read'])).toBeNull()
    expect(await detectInsufficientScopeForMcpRequest(reqWriteTool, ['lifetask:write'])).toBeNull()
  })

  it('serves healthz, OAuth discovery, static PAT step-up, OAuth signup+seeding, token exchange, and /mcp calls', async () => {
    const apiCalls: Array<{ path: string; method: string; headers: Record<string, string>; body: string | null }> = []
    const mockFetcher: HttpFetcher = {
      async fetch(input, init) {
        const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url)
        const headers: Record<string, string> = {}
        new Headers(init?.headers).forEach((v, k) => {
          headers[k.toLowerCase()] = v
        })
        const body = typeof init?.body === 'string' ? init.body : null
        apiCalls.push({ path: url.pathname, method: init?.method ?? 'GET', headers, body })

        if (url.pathname === '/api/auth/sign-up/email') {
          return new Response(
            JSON.stringify({
              user: { id: 'user-new-1', email: 'newuser@example.com', name: 'New User', role: 'user' }
            }),
            { status: 200, headers: { 'content-type': 'application/json' } }
          )
        }
        if (url.pathname === '/user-preferences' && (init?.method ?? 'GET') === 'GET') {
          return new Response(JSON.stringify({ data: { items: [] } }), { status: 200 })
        }
        if (url.pathname === '/areas' && (init?.method ?? 'GET') === 'GET') {
          return new Response(JSON.stringify({ data: { items: [] } }), { status: 200 })
        }
        if (url.pathname === '/user-preferences' && init?.method === 'POST') {
          return new Response(JSON.stringify({ data: { id: 'pref-1' } }), { status: 201 })
        }
        if (url.pathname === '/areas' && init?.method === 'POST') {
          return new Response(JSON.stringify({ data: { id: 'area-1', isInbox: true } }), { status: 201 })
        }
        if (url.pathname === '/health/ready') {
          return new Response(JSON.stringify({ status: 'ready', dependencies: { db: 'ok' } }), { status: 200 })
        }
        return new Response(JSON.stringify({ error: { code: 'NOT_FOUND', message: 'Not found' } }), { status: 404 })
      }
    }

    const kv = createInMemoryKv()
    const worker = buildMcpWorker({ fetcher: mockFetcher })
    const ctx = createExecCtx()

    const { origin, close } = await startWorkerHttpServer((request, port) => {
      const env: WorkerEnv = {
        OAUTH_KV: kv,
        MCP_SERVER_NAME: 'lifetask-mcp',
        MCP_SERVER_VERSION: '0.1.0',
        MCP_SERVER_URL: `http://127.0.0.1:${port}/mcp`,
        ALLOWED_HOSTNAMES: 'localhost,127.0.0.1',
        LIFETASK_API_URL: 'http://localhost:8789',
        INTERNAL_MCP_SECRET: '0123456789abcdef0123456789abcdef',
        MCP_API_TOKEN: 'pat-secret-token-value',
        MCP_API_TOKEN_USER_ID: 'pat-user-1',
        MCP_API_TOKEN_SCOPES: 'lifetask:read'
      }
      return worker.fetch(request, env, ctx)
    })

    try {
      // 1. /healthz
      const healthRes = await fetch(`${origin}/healthz`)
      expect(healthRes.status).toBe(200)
      const healthJson = (await healthRes.json()) as { ok: boolean; oauth: boolean }
      expect(healthJson.ok).toBe(true)
      expect(healthJson.oauth).toBe(true)

      // 2. OAuth discovery metadata
      const asMetaRes = await fetch(`${origin}/.well-known/oauth-authorization-server`)
      expect(asMetaRes.status).toBe(200)
      const asMeta = (await asMetaRes.json()) as {
        authorization_endpoint: string
        token_endpoint: string
        registration_endpoint: string
      }
      expect(asMeta.authorization_endpoint).toContain('/authorize')
      expect(asMeta.token_endpoint).toContain('/oauth/token')
      expect(asMeta.registration_endpoint).toContain('/oauth/register')

      const prMetaRes = await fetch(`${origin}/.well-known/oauth-protected-resource/mcp`)
      expect(prMetaRes.status).toBe(200)
      const prMeta = (await prMetaRes.json()) as { resource: string; authorization_servers: string[] }
      expect(prMeta.resource).toBe(`${origin}/mcp`)
      expect(prMeta.authorization_servers).toContain(origin)

      // 3. Static PAT step-up test: PAT has only lifetask:read, calling create_task returns 403 insufficient_scope
      const stepUpRes = await fetch(`${origin}/mcp`, {
        method: 'POST',
        headers: {
          authorization: 'Bearer pat-secret-token-value',
          'content-type': 'application/json',
          accept: 'application/json, text/event-stream'
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'tools/call',
          params: { name: 'create_task', arguments: { title: 'Blocked without write scope' } }
        })
      })
      expect(stepUpRes.status).toBe(403)
      const wwwAuth = stepUpRes.headers.get('www-authenticate') ?? ''
      expect(wwwAuth).toContain('insufficient_scope')
      expect(wwwAuth).toContain('lifetask:write')

      // 4. Dynamic client registration + GET /authorize + POST signup + starter seeding
      const regRes = await fetch(`${origin}/oauth/register`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          client_name: 'Test MCP Client',
          redirect_uris: ['http://127.0.0.1:9999/callback'],
          grant_types: ['authorization_code', 'refresh_token'],
          response_types: ['code'],
          token_endpoint_auth_method: 'none'
        })
      })
      expect(regRes.status).toBe(201)
      const regData = (await regRes.json()) as { client_id: string }

      const authUrl = `${origin}/authorize?client_id=${encodeURIComponent(regData.client_id)}&redirect_uri=${encodeURIComponent('http://127.0.0.1:9999/callback')}&response_type=code&scope=${encodeURIComponent('lifetask:read lifetask:write')}&state=state-xyz&code_challenge=E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM&code_challenge_method=S256`
      const getAuthRes = await fetch(authUrl)
      expect(getAuthRes.status).toBe(200)
      const getHtml = await getAuthRes.text()
      const csrfMatch = /name="csrfToken" value="([^"]+)"/.exec(getHtml)
      expect(csrfMatch?.[1]).toBeTruthy()
      const cookieHeader = (getAuthRes.headers.get('set-cookie') ?? '').split(';')[0] ?? ''

      const form = new URLSearchParams({
        csrfToken: csrfMatch![1]!,
        authMode: 'signup',
        displayName: 'New User',
        email: 'newuser@example.com',
        password: 'Password123!',
        timezone: 'America/New_York',
        action: 'approve'
      })
      form.append('scopes', 'lifetask:read')
      form.append('scopes', 'lifetask:write')

      const postAuthRes = await fetch(authUrl, {
        method: 'POST',
        redirect: 'manual',
        headers: {
          'content-type': 'application/x-www-form-urlencoded',
          cookie: cookieHeader
        },
        body: form.toString()
      })
      expect(postAuthRes.status).toBe(302)
      const redirectLocation = postAuthRes.headers.get('location') ?? ''
      expect(redirectLocation).toContain('http://127.0.0.1:9999/callback')
      expect(redirectLocation).toContain('code=')
      expect(redirectLocation).toContain('state=state-xyz')

      expect(apiCalls.some((c) => c.path === '/user-preferences' && c.method === 'POST')).toBe(true)
      expect(apiCalls.some((c) => c.path === '/areas' && c.method === 'POST')).toBe(true)

      // 5. Exchange authorization code + PKCE verifier at /oauth/token
      const authCode = new URL(redirectLocation).searchParams.get('code')
      expect(authCode).toBeTruthy()
      const tokenForm = new URLSearchParams({
        grant_type: 'authorization_code',
        code: authCode!,
        client_id: regData.client_id,
        redirect_uri: 'http://127.0.0.1:9999/callback',
        code_verifier: 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'
      })
      const tokenRes = await fetch(`${origin}/oauth/token`, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: tokenForm.toString()
      })
      expect(tokenRes.status).toBe(200)
      const tokenJson = (await tokenRes.json()) as { access_token: string; token_type: string }
      expect(tokenJson.access_token).toBeTruthy()
      expect(tokenJson.token_type.toLowerCase()).toBe('bearer')

      // 6. Execute MCP initialize + check_api_health via Streamable HTTP with issued OAuth token
      const mcpInitRes = await fetch(`${origin}/mcp`, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${tokenJson.access_token}`,
          'content-type': 'application/json',
          accept: 'application/json, text/event-stream'
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 10,
          method: 'initialize',
          params: {
            protocolVersion: '2025-03-26',
            capabilities: {},
            clientInfo: { name: 'vitest-mcp-client', version: '0.1.0' }
          }
        })
      })
      expect(mcpInitRes.status).toBe(200)

      const mcpToolRes = await fetch(`${origin}/mcp`, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${tokenJson.access_token}`,
          'content-type': 'application/json',
          accept: 'application/json, text/event-stream'
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 11,
          method: 'tools/call',
          params: { name: 'check_api_health', arguments: {} }
        })
      })
      expect(mcpToolRes.status).toBe(200)
      const mcpToolBody = await mcpToolRes.text()
      expect(mcpToolBody).toContain('ready')
    } finally {
      await close()
    }
  })
})
