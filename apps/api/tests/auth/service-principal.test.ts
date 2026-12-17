import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { signServicePrincipalHeaders } from '../../src/core/auth/service-principal.js'
import { createTestApp, type TestApp } from '../support/harness.js'

const secret = 'super-secret-internal-mcp-hmac-key-32chars'

describe('internal MCP service principal authentication', () => {
  let app: TestApp

  beforeEach(async () => {
    app = await createTestApp({
      env: { INTERNAL_MCP_SECRET: secret },
      dispatchOutbox: false
    })
  })

  afterEach(async () => {
    await app.close()
  })

  it('authenticates requests carrying a valid HMAC service principal signature', async () => {
    const headers = await signServicePrincipalHeaders(
      { userId: 'user-mcp-1', email: 'mcp@example.test', roles: ['user'] },
      secret,
      app.clock.now()
    )
    const created = await app.send(
      'POST',
      '/areas',
      {
        name: 'MCP Personal',
        description: null,
        icon: 'home',
        color: 'blue',
        workflow: 'now_later',
        defaultSection: 'now',
        wipLimit: 5,
        showBadgeCount: true,
        isInbox: true,
        isArchived: false,
        sortOrder: 0,
        isEncrypted: false,
        encryptionNonce: null
      },
      headers
    )
    expect(created.status).toBe(201)
    expect(created.body.data.ownerId).toBe('user-mcp-1')
  })

  it('rejects expired or tampered service principal headers', async () => {
    const stale = await signServicePrincipalHeaders(
      { userId: 'user-mcp-1', email: 'mcp@example.test', roles: ['user'] },
      secret,
      app.clock.now() - 120_000
    )
    const staleRes = await app.send('GET', '/areas', undefined, stale)
    expect(staleRes.status).toBe(401)

    const valid = await signServicePrincipalHeaders(
      { userId: 'user-mcp-1', email: 'mcp@example.test', roles: ['user'] },
      secret,
      app.clock.now()
    )
    const tampered = { ...valid, 'x-lifetask-service-signature': 'tampered-signature' }
    const tamperedRes = await app.send('GET', '/areas', undefined, tampered)
    expect(tamperedRes.status).toBe(401)
  })
})
