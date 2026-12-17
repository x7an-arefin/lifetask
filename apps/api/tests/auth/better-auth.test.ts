import { getMigrations } from 'better-auth/db/migration'
import { hashPassword as hashScryptPassword } from 'better-auth/crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { BetterAuthProvider } from '../../src/infrastructure/auth/better-auth.js'
import { createTestApp, type TestApp } from '../support/harness.js'

const origin = 'http://localhost:3000'
const password = 'correct-horse-battery-staple'
const probe = '/files/00000000-0000-4000-8000-000000000000'
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4])

function cookieFrom(response: Response): string {
  return response.headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .join('; ')
}

describe('better auth integration', () => {
  let app: TestApp
  let cookie = ''
  let setCookie: string[] = []
  let userId = ''

  const signUp = async (email: string): Promise<Response> =>
    app.instance.hono.request('/api/auth/sign-up/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin },
      body: JSON.stringify({ name: 'Ada', email, password })
    })

  beforeAll(async () => {
    app = await createTestApp({
      env: { AUTH_PROVIDER: 'better-auth', AUTH_ALLOW_MOCK: 'false', BETTER_AUTH_SECRET: 'unit-test-secret-unit-test-secret-0123', CORS_ORIGINS: 'http://app.example.test' },
      dispatchOutbox: false
    })
    const response = await signUp('ada@example.test')
    expect(response.status).toBe(200)
    setCookie = response.headers.getSetCookie()
    cookie = cookieFrom(response)
    userId = ((await response.json()) as { user: { id: string } }).user.id
  })

  afterAll(async () => {
    await app.close()
  })

  it('ships a versioned schema that matches what Better Auth expects', async () => {
    const provider = app.infrastructure.auth as BetterAuthProvider
    const plan = await getMigrations(provider.instance.options)
    expect(plan.toBeCreated).toEqual([])
    expect(plan.toBeAdded).toEqual([])
  })

  it('issues an http-only lax session cookie', () => {
    const session = setCookie.find((value) => value.includes('session_token')) ?? ''
    expect(session).toMatch(/HttpOnly/i)
    expect(session).toMatch(/SameSite=Lax/i)
    expect(session).toMatch(/Path=\//)
  })

  it('resolves the session for lifecycle-protected routes', async () => {
    expect((await app.send('GET', probe, undefined, { cookie })).status).toBe(404)
    expect((await app.send('GET', probe)).status).toBe(401)
    const created = await app.sendBytes('POST', '/files', png, { 'content-type': 'image/png', cookie })
    expect(created.status).toBe(201)
    const owner = await app.infrastructure.database.query<{ owner_id: string }>('SELECT owner_id FROM files WHERE id = ?', [created.body.data.id as string])
    expect(owner.rows[0]?.owner_id).toBe(userId)
  })

  it('does not accept the session token as a bearer credential', async () => {
    const token = decodeURIComponent(cookie.split('session_token=')[1]?.split(';')[0] ?? '')
    expect(token.length).toBeGreaterThan(10)
    expect((await app.send('GET', probe, undefined, { authorization: `Bearer ${token}` })).status).toBe(401)
    expect((await app.send('GET', probe, undefined, { authorization: `Bearer ${token.split('.')[0]}` })).status).toBe(401)
  })

  it('enforces role permissions through Better Auth access control', async () => {
    const auth = app.infrastructure.auth
    expect(auth.hasPermission(['user'], { resource: 'file', action: 'create' })).toBe(true)
    expect(auth.hasPermission(['user'], { resource: 'user', action: 'ban' })).toBe(false)
    expect(auth.hasPermission(['admin'], { resource: 'user', action: 'ban' })).toBe(true)
    expect(auth.hasPermission(['auditor'], { resource: 'file', action: 'read' })).toBe(false)
    expect(auth.hasPermission(['user'], { resource: 'invoice', action: 'read' })).toBe(false)

    await app.infrastructure.database.query('UPDATE "user" SET role = ? WHERE id = ?', ['auditor', userId])
    const denied = await app.sendBytes('POST', '/files', png, { 'content-type': 'image/png', cookie })
    expect(denied.status).toBe(403)
    expect(denied.body.error.code).toBe('FORBIDDEN')
    await app.infrastructure.database.query('UPDATE "user" SET role = ? WHERE id = ?', ['user', userId])
  })

  it('refuses banned users', async () => {
    await app.infrastructure.database.query('UPDATE "user" SET banned = 1 WHERE id = ?', [userId])
    expect((await app.send('GET', probe, undefined, { cookie })).status).toBe(401)
    await app.infrastructure.database.query('UPDATE "user" SET banned = 0 WHERE id = ?', [userId])
  })

  it('rejects sign-in from an origin that is not trusted and accepts configured CORS origins', async () => {
    const attempt = async (from: string): Promise<Response> =>
      app.instance.hono.request('/api/auth/sign-in/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: from, cookie },
        body: JSON.stringify({ email: 'ada@example.test', password })
      })
    expect((await attempt('https://evil.example')).status).toBe(403)
    const trusted = await attempt('http://app.example.test')
    expect(trusted.status).toBe(200)
    expect(trusted.headers.get('access-control-allow-origin')).toBe('http://app.example.test')
    expect(trusted.headers.get('access-control-allow-credentials')).toBe('true')
  })

  it('rejects wrong passwords and weak passwords', async () => {
    const wrong = await app.instance.hono.request('/api/auth/sign-in/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin },
      body: JSON.stringify({ email: 'ada@example.test', password: 'not-the-password' })
    })
    expect(wrong.status).toBe(401)
    const weak = await app.instance.hono.request('/api/auth/sign-up/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin },
      body: JSON.stringify({ name: 'Bob', email: 'bob@example.test', password: 'short' })
    })
    expect(weak.status).toBe(400)
  })

  it('stores PBKDF2-SHA256 password hashes and verifies legacy scrypt hashes', async () => {
    const account = await app.infrastructure.database.query<{ password: string }>('SELECT password FROM "account" WHERE "userId" = ?', [userId])
    const storedHash = account.rows[0]?.password ?? ''
    expect(storedHash).toMatch(/^pbkdf2-sha256\$100000\$[0-9a-f]{32}\$[0-9a-f]{64}$/)

    const legacyHash = await hashScryptPassword('legacy-password-value')
    await app.infrastructure.database.query('UPDATE "account" SET password = ? WHERE "userId" = ?', [legacyHash, userId])
    const legacySignIn = await app.instance.hono.request('/api/auth/sign-in/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin, 'cf-connecting-ip': '203.0.113.51' },
      body: JSON.stringify({ email: 'ada@example.test', password: 'legacy-password-value' })
    })
    expect(legacySignIn.status).toBe(200)

    await app.infrastructure.database.query('UPDATE "account" SET password = ? WHERE "userId" = ?', [storedHash, userId])
    const restoredSignIn = await app.instance.hono.request('/api/auth/sign-in/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin, 'cf-connecting-ip': '203.0.113.52' },
      body: JSON.stringify({ email: 'ada@example.test', password })
    })
    expect(restoredSignIn.status).toBe(200)
  })
})
