import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, type TestApp } from '../support/harness.js'

const alice = { 'x-mock-user': 'alice', 'x-mock-email': 'alice@example.test' }
const bob = { 'x-mock-user': 'bob', 'x-mock-email': 'bob@example.test' }

describe('integrations lifecycle', () => {
  let app: TestApp

  beforeEach(async () => {
    app = await createTestApp({ dispatchOutbox: false })
  })

  afterEach(async () => {
    await app.close()
  })

  it('requires session to issue/revoke tokens and Bearer token for ingest routes', async () => {
    expect((await app.send('POST', '/integrations/tokens', { name: 'Zapier' })).status).toBe(401)
    expect((await app.send('GET', '/integrations/ingest/vault-key')).status).toBe(401)
    expect((await app.send('POST', '/integrations/ingest/notes', { title: 'Hi' })).status).toBe(401)
    expect(
      (await app.send('POST', '/integrations/ingest/notes', { title: 'Hi' }, { authorization: 'Bearer invalid' })).status
    ).toBe(401)
  })

  it('issues hashed tokens, enforces scopes/revocation/expiry, returns only public vault key, and deduplicates ingest', async () => {
    const area = await app.send(
      'POST',
      '/areas',
      { name: 'Inbox', icon: 'inbox', color: 'blue', workflow: 'now_later', defaultSection: 'now', wipLimit: 5, showBadgeCount: true, isInbox: true, isArchived: false, sortOrder: 0, isEncrypted: false },
      alice
    )
    const areaId = area.body.data.id as string

    const bobArea = await app.send(
      'POST',
      '/areas',
      { name: 'Bob', icon: 'inbox', color: 'gray', workflow: 'now_later', defaultSection: 'now', wipLimit: 5, showBadgeCount: true, isInbox: true, isArchived: false, sortOrder: 0, isEncrypted: false },
      bob
    )

    const habit = await app.send(
      'POST',
      '/habits',
      { name: 'Pushups', color: 'green', period: 'day', trackingMode: 'many', targetCount: 10, polarity: 'positive', daysOfWeek: 'mon,tue,wed,thu,fri,sat,sun', reminderTimesJson: '[]', currentStreak: 0, recordStreak: 0, isArchived: false, sortOrder: 0, isEncrypted: false },
      alice
    )

    await app.send(
      'POST',
      '/user-vaults',
      { algorithm: 'nacl-box', kdfAlgorithm: 'argon2id', kdfSalt: 'salt', publicKey: 'curve25519-pub', encryptedPrivateKey: 'never-expose', encryptedPrivateKeyNonce: 'n', recoveryKitConfigured: false, keyVersion: 2 },
      alice
    )

    const pastTok = await app.send('POST', '/integrations/tokens', { name: 'Old', expiresAt: 1_700_000_000_000 }, alice)
    expect(pastTok.status).toBe(400)

    const limited = await app.send('POST', '/integrations/tokens', { name: 'Tasks Only', scopes: ['ingest:tasks'] }, alice)
    expect(limited.status).toBe(201)
    const limitedRaw = limited.body.data.token as string
    expect(limitedRaw.startsWith('lt_')).toBe(true)

    const forbidden = await app.send('GET', '/integrations/ingest/vault-key', undefined, { authorization: `Bearer ${limitedRaw}` })
    expect(forbidden.status).toBe(403)

    const issued = await app.send('POST', '/integrations/tokens', { name: 'Full Automation', expiresAt: 1_800_060_000_000 }, alice)
    expect(issued.status).toBe(201)
    const raw = issued.body.data.token as string
    const tokenId = issued.body.data.id as string
    const bearer = { authorization: `Bearer ${raw}` }

    const stored = await app.infrastructure.database.query<Record<string, unknown>>('SELECT token_hash FROM access_tokens WHERE id = ?', [tokenId])
    expect(stored.rows[0]?.token_hash).not.toBe(raw)
    expect(String(stored.rows[0]?.token_hash)).toMatch(/^[0-9a-f]{64}$/)

    const vk = await app.send('GET', '/integrations/ingest/vault-key', undefined, bearer)
    expect(vk.status).toBe(200)
    expect(vk.body.data).toEqual({ algorithm: 'nacl-box', publicKey: 'curve25519-pub', keyVersion: 2 })

    expect(
      (await app.send('POST', '/integrations/ingest/tasks', { areaId: bobArea.body.data.id, title: 'Cross-user' }, bearer)).status
    ).toBe(404)

    const t1 = await app.send('POST', '/integrations/ingest/tasks', { areaId, title: 'From email', source: 'email', sourceId: 'msg-42' }, bearer)
    expect(t1.status).toBe(201)
    expect(t1.body.data).toMatchObject({ entity: 'task', deduplicated: false })

    const t2 = await app.send('POST', '/integrations/ingest/tasks', { areaId, title: 'From email', source: 'email', sourceId: 'msg-42' }, bearer)
    expect(t2.status).toBe(201)
    expect(t2.body.data).toEqual({ id: t1.body.data.id, entity: 'task', deduplicated: true })

    const n1 = await app.send('POST', '/integrations/ingest/notes', { title: 'Clipped', content: 'body', source: 'bookmarklet', sourceId: 'u1' }, bearer)
    expect(n1.status).toBe(201)
    const j1 = await app.send('POST', '/integrations/ingest/journal', { content: 'Quick reflection', source: 'shortcuts' }, bearer)
    expect(j1.status).toBe(201)
    const h1 = await app.send('POST', '/integrations/ingest/habits', { habitId: habit.body.data.id, count: 5 }, bearer)
    expect(h1.status).toBe(201)
    const c1 = await app.send('POST', '/integrations/ingest/contacts', { firstName: 'Alex', reconnectCadence: 'monthly' }, bearer)
    expect(c1.status).toBe(201)

    const usedRow = await app.infrastructure.database.query<Record<string, unknown>>('SELECT last_used_at FROM access_tokens WHERE id = ?', [tokenId])
    expect(usedRow.rows[0]?.last_used_at).toBe(1_800_000_000_000)

    const expiring = await app.send('POST', '/integrations/tokens', { name: 'Short', expiresAt: 1_800_000_010_000 }, alice)
    const expiringBearer = { authorization: `Bearer ${expiring.body.data.token as string}` }
    app.clock.advance(20_000)
    expect((await app.send('GET', '/integrations/ingest/vault-key', undefined, expiringBearer)).status).toBe(401)

    expect((await app.send('POST', `/integrations/tokens/${tokenId}/revoke`, undefined, bob)).status).toBe(404)
    const revoked = await app.send('POST', `/integrations/tokens/${tokenId}/revoke`, undefined, alice)
    expect(revoked.status).toBe(200)
    expect(revoked.body.data.isRevoked).toBe(true)

    expect((await app.send('GET', '/integrations/ingest/vault-key', undefined, bearer)).status).toBe(401)
  })
})
