import { describe, expect, it } from 'vitest'
import {
  createLifetaskApiClient,
  createLifetaskMcpServer,
  findLifetaskTool,
  type HttpFetcher
} from '../src/index.js'

interface RecordedCall {
  url: string
  method: string
  headers: Record<string, string>
  body: string | null
}

function createMockFetcher(handler: (call: RecordedCall) => Response): { fetcher: HttpFetcher; calls: RecordedCall[] } {
  const calls: RecordedCall[] = []
  const fetcher: HttpFetcher = {
    async fetch(input, init) {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
      const headers: Record<string, string> = {}
      const rawHeaders = new Headers(init?.headers)
      rawHeaders.forEach((value, key) => {
        headers[key.toLowerCase()] = value
      })
      const body = typeof init?.body === 'string' ? init.body : null
      const call: RecordedCall = {
        url,
        method: init?.method ?? 'GET',
        headers,
        body
      }
      calls.push(call)
      return handler(call)
    }
  }
  return { fetcher, calls }
}

describe('LifeTask API client & MCP tools e2e', () => {
  it('signs service-principal headers and initializes starter workspace defaults idempotently', async () => {
    const { fetcher, calls } = createMockFetcher((call) => {
      const path = new URL(call.url).pathname
      if (call.method === 'GET' && (path === '/user-preferences' || path === '/areas')) {
        return new Response(JSON.stringify({ data: { items: [], limit: 1, offset: 0 } }), {
          status: 200,
          headers: { 'content-type': 'application/json' }
        })
      }
      if (call.method === 'POST' && path === '/user-preferences') {
        return new Response(JSON.stringify({ data: { id: 'pref-1', timezone: 'Asia/Dhaka' } }), {
          status: 201,
          headers: { 'content-type': 'application/json' }
        })
      }
      if (call.method === 'POST' && path === '/areas') {
        return new Response(JSON.stringify({ data: { id: 'area-1', name: 'Personal Life', isInbox: true } }), {
          status: 201,
          headers: { 'content-type': 'application/json' }
        })
      }
      return new Response(JSON.stringify({ error: { code: 'NOT_FOUND', message: 'Not found' } }), { status: 404 })
    })

    const client = createLifetaskApiClient({
      baseUrl: 'http://localhost:8789',
      fetcher,
      principal: { userId: 'user-123', email: 'alice@example.com', roles: ['user'] },
      internalSecret: '0123456789abcdef0123456789abcdef',
      nowMs: () => 1_760_000_000_000
    })

    const initTool = findLifetaskTool('initialize_workspace_defaults')
    expect(initTool).toBeDefined()
    const parsed = initTool!.inputSchema.parse({ timezone: 'Asia/Dhaka' })
    const result = (await initTool!.execute(client, parsed)) as Record<string, unknown>

    expect(result.initializedPreferences).toBe(true)
    expect(result.createdDefaultArea).toBe(true)
    expect(calls).toHaveLength(4)
    for (const call of calls) {
      expect(call.headers['x-lifetask-service-principal']).toBeTruthy()
      expect(call.headers['x-lifetask-service-ts']).toBe('1760000000000')
      expect(call.headers['x-lifetask-service-signature']).toBeTruthy()
    }
  })

  it('publishes note by resolving missing title/content and serializes tags on note creation', async () => {
    const noteId = '11111111-1111-4111-8111-111111111111'
    const { fetcher, calls } = createMockFetcher((call) => {
      const path = new URL(call.url).pathname
      if (call.method === 'POST' && path === '/notes') {
        return new Response(JSON.stringify({ data: { id: noteId, title: 'Weekly Plan' } }), { status: 201 })
      }
      if (call.method === 'GET' && path === `/notes/${noteId}`) {
        return new Response(JSON.stringify({ data: { id: noteId, title: 'Fetched Title', content: 'Fetched Body' } }), { status: 200 })
      }
      if (call.method === 'POST' && path === '/shared-notes/publish') {
        return new Response(JSON.stringify({ data: { id: 'share-1', shareSlug: 'fetched-slug', isActive: true } }), { status: 200 })
      }
      return new Response('{}', { status: 404 })
    })

    const client = createLifetaskApiClient({
      baseUrl: 'https://api.lifetask.example',
      fetcher,
      principal: { userId: 'user-123', email: null, roles: ['user'] },
      internalSecret: '0123456789abcdef0123456789abcdef'
    })

    const createNote = findLifetaskTool('create_note')!
    await createNote.execute(
      client,
      createNote.inputSchema.parse({
        title: 'Weekly Plan',
        content: 'Focus on shipping MCP worker',
        tags: ['work', 'mcp']
      })
    )
    const createBody = JSON.parse(calls[0]!.body!) as Record<string, unknown>
    expect(createBody.tagsJson).toBe('["work","mcp"]')
    expect(createBody.wordCount).toBe(5)

    const shareTool = findLifetaskTool('manage_public_note_share')!
    const shareRes = (await shareTool.execute(
      client,
      shareTool.inputSchema.parse({ action: 'publish', noteId })
    )) as Record<string, unknown>
    expect(shareRes.shareSlug).toBe('fetched-slug')
    const publishBody = JSON.parse(calls[2]!.body!) as Record<string, unknown>
    expect(publishBody.title).toBe('Fetched Title')
    expect(publishBody.content).toBe('Fetched Body')
  })

  it('constructs McpServer cleanly for both full and compact toolset modes', () => {
    const { fetcher } = createMockFetcher(() => new Response('{}', { status: 200 }))
    const client = createLifetaskApiClient({
      baseUrl: 'http://localhost:8789',
      fetcher,
      principal: { userId: 'u1', email: 'u1@example.com', roles: ['user'] }
    })

    const fullServer = createLifetaskMcpServer({
      client,
      principal: { userId: 'u1', email: 'u1@example.com', roles: ['user'], scopes: ['lifetask:read', 'lifetask:write'] },
      toolset: 'full'
    })
    const compactServer = createLifetaskMcpServer({
      client,
      principal: { userId: 'u1', email: 'u1@example.com', roles: ['user'], scopes: ['lifetask:read'] },
      toolset: 'compact'
    })

    expect(fullServer).toBeDefined()
    expect(compactServer).toBeDefined()
  })
})
