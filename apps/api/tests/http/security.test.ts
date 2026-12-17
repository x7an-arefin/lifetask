import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, type TestApp } from '../support/harness.js'

const alice = { 'x-mock-user': 'alice' }
const probe = '/files/00000000-0000-4000-8000-000000000000'
const webhook = '/webhooks/plunk/delivery'

describe('http security', () => {
  let app: TestApp

  beforeEach(async () => {
    app = await createTestApp({ env: { CORS_ORIGINS: 'https://app.example.test', BODY_LIMIT_BYTES: '256', RATE_LIMIT_MAX: '5', RATE_LIMIT_WINDOW_MS: '60000' }, dispatchOutbox: false })
  })

  afterEach(async () => {
    await app.close()
  })

  it('sets hardening headers and a request id on every response', async () => {
    const response = await app.send('GET', '/health/live')
    expect(response.status).toBe(200)
    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
    expect(response.headers.get('x-frame-options')).toBe('SAMEORIGIN')
    expect(response.headers.get('strict-transport-security')).toContain('max-age')
    expect(response.headers.get('x-request-id')).toMatch(/^[0-9a-f-]{36}$/)
    const echoed = await app.send('GET', '/health/live', undefined, { 'x-request-id': 'client-supplied-id-01' })
    expect(echoed.headers.get('x-request-id')).toBe('client-supplied-id-01')
    const unsafe = await app.send('GET', '/health/live', undefined, { 'x-request-id': '<script>' })
    expect(unsafe.headers.get('x-request-id')).not.toBe('<script>')
  })

  it('allows only configured origins with credentials', async () => {
    const allowed = await app.send('GET', '/health/live', undefined, { origin: 'https://app.example.test' })
    expect(allowed.headers.get('access-control-allow-origin')).toBe('https://app.example.test')
    expect(allowed.headers.get('access-control-allow-credentials')).toBe('true')
    const denied = await app.send('GET', '/health/live', undefined, { origin: 'https://evil.example' })
    expect(denied.headers.get('access-control-allow-origin')).toBeNull()
    const preflight = await app.send('OPTIONS', probe, undefined, { origin: 'https://evil.example', 'access-control-request-method': 'POST' })
    expect(preflight.headers.get('access-control-allow-origin')).toBeNull()
  })

  it('rejects oversized and malformed bodies before business logic', async () => {
    const large = await app.send('POST', webhook, { execution: { id: 'x' }, event: { emailId: 'y'.repeat(2000) } })
    expect(large.status).toBe(413)
    expect(large.body.error.code).toBe('PAYLOAD_TOO_LARGE')
    const malformed = await app.instance.hono.request(webhook, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"execution":' })
    expect(malformed.status).toBe(400)
    const wrongType = await app.instance.hono.request(webhook, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: 'execution=x' })
    expect(wrongType.status).toBe(400)
    expect((await app.infrastructure.database.query('SELECT event_key FROM email_events')).rows).toHaveLength(0)
  })

  it('rate limits by client and exempts health probes', async () => {
    const statuses: number[] = []
    for (let index = 0; index < 7; index += 1) statuses.push((await app.send('GET', probe, undefined, alice)).status)
    expect(statuses.slice(0, 5)).toEqual([404, 404, 404, 404, 404])
    expect(statuses.slice(5)).toEqual([429, 429])
    const limited = await app.send('GET', probe, undefined, alice)
    expect(limited.body.error).toMatchObject({ code: 'RATE_LIMITED', retryable: true })
    expect(Number(limited.headers.get('retry-after'))).toBeGreaterThan(0)
    expect((await app.send('GET', '/health/live')).status).toBe(200)
    expect((await app.send('GET', probe, undefined, { ...alice, 'cf-connecting-ip': '203.0.113.9' })).status).toBe(404)
  })

  it('returns structured errors without stack traces or internals', async () => {
    const missing = await app.send('GET', '/does-not-exist')
    expect(missing.status).toBe(404)
    expect(missing.body.error).toMatchObject({ code: 'NOT_FOUND', retryable: false })
    expect(missing.body.error.requestId).toBe(missing.headers.get('x-request-id'))

    await app.infrastructure.database.query('DROP TABLE files')
    const broken = await app.send('GET', probe, undefined, { ...alice, 'cf-connecting-ip': '203.0.113.10' })
    expect(broken.status).toBe(500)
    const text = JSON.stringify(broken.body)
    expect(broken.body.error.code).toBe('INTERNAL_ERROR')
    expect(text).not.toMatch(/no such table|sqlite|at \w+ \(|\.ts:\d+/i)
  })
})

describe('health reporting', () => {
  it('reports dependency classes and degrades without leaking details', async () => {
    const app = await createTestApp()
    try {
      const ready = await app.send('GET', '/health/ready')
      expect(ready.status).toBe(200)
      expect(ready.body.status).toBe('ok')
      const byName = Object.fromEntries((ready.body.dependencies as Array<{ name: string; classification: string; state: string }>).map((item) => [item.name, item]))
      expect(byName.database).toMatchObject({ classification: 'critical', state: 'connected', provider: 'sqlite' })
      expect(byName.email).toMatchObject({ classification: 'feature-dependent' })
      expect(byName.monitoring).toMatchObject({ classification: 'optional', state: 'disabled' })
      expect(JSON.stringify(ready.body)).not.toContain('detail')

      await app.infrastructure.database.close()
      const down = await app.send('GET', '/health/ready')
      expect(down.status).toBe(503)
      expect(down.body.status).toBe('unavailable')
      expect((await app.send('GET', '/health/live')).status).toBe(200)
    } finally {
      await app.close()
    }
  })
})
