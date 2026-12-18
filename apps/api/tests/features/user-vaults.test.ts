import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, type TestApp } from '../support/harness.js'

const alice = { 'x-mock-user': 'alice', 'x-mock-email': 'alice@example.test' }
const bob = { 'x-mock-user': 'bob', 'x-mock-email': 'bob@example.test' }
const valid = { algorithm: 'sample algorithm', kdfAlgorithm: 'sample kdfAlgorithm', kdfSalt: 'sample kdfSalt', publicKey: 'sample publicKey', encryptedPrivateKey: 'sample encryptedPrivateKey', encryptedPrivateKeyNonce: 'sample encryptedPrivateKeyNonce', recoveryKitConfigured: true, recoveryKitVerifiedAt: 0, inboundEmailAlias: 'sample inboundEmailAlias', inboundEmailAreaId: 'sample inboundEmailAreaId', keyVersion: 1 }
const changes = { algorithm: 'changed algorithm' }
const invalid = { algorithm: 12345, kdfAlgorithm: 'sample kdfAlgorithm', kdfSalt: 'sample kdfSalt', publicKey: 'sample publicKey', encryptedPrivateKey: 'sample encryptedPrivateKey', encryptedPrivateKeyNonce: 'sample encryptedPrivateKeyNonce', recoveryKitConfigured: true, recoveryKitVerifiedAt: 0, inboundEmailAlias: 'sample inboundEmailAlias', inboundEmailAreaId: 'sample inboundEmailAreaId', keyVersion: 1 }

describe('user-vaults feature', () => {
  let app: TestApp

  beforeEach(async () => {
    app = await createTestApp({ dispatchOutbox: false })
  })

  afterEach(async () => {
    await app.close()
  })

  it('requires a session', async () => {
    const response = await app.send('GET', '/user-vaults')
    expect(response.status).toBe(401)
    expect(response.body.error.code).toBe('UNAUTHENTICATED')
  })

  it('creates, reads, updates, lists and deletes a user vault', async () => {
    const created = await app.send('POST', '/user-vaults', valid, alice)
    expect(created.status).toBe(201)
    expect(created.body.data).toMatchObject(valid)
    const id = created.body.data.id as string
    expect(created.headers.get('location')).toBe(`/user-vaults/${id}`)

    const fetched = await app.send('GET', `/user-vaults/${id}`, undefined, alice)
    expect(fetched.status).toBe(200)
    expect(fetched.body.data.ownerId).toBe('alice')

    const updated = await app.send('PATCH', `/user-vaults/${id}`, changes, alice)
    expect(updated.status).toBe(200)
    expect(updated.body.data).toMatchObject(changes)

    const listed = await app.send('GET', '/user-vaults?limit=10', undefined, alice)
    expect(listed.body.data.items).toHaveLength(1)
    expect(listed.body.data.items[0]).toMatchObject(changes)

    const removed = await app.send('DELETE', `/user-vaults/${id}`, undefined, alice)
    expect(removed.status).toBe(204)
    const missing = await app.send('GET', `/user-vaults/${id}`, undefined, alice)
    expect(missing.status).toBe(404)
  })

  it('rejects a queued write after an account switch', async () => {
    const stale = { ...bob, 'x-lifetask-expected-owner': 'alice' }
    expect((await app.send('POST', '/user-vaults', valid, stale)).status).toBe(401)
    expect((await app.send('GET', '/user-vaults', undefined, bob)).body.data.items).toEqual([])
  })

  it('keeps wrapped keys owner-only and prevents ambiguous duplicate vaults', async () => {
    const first = await app.send('POST', '/user-vaults', valid, alice)
    expect(first.status).toBe(201)
    expect((await app.send('POST', '/user-vaults', valid, alice)).status).toBe(409)
    const admin = { ...bob, 'x-mock-roles': 'admin' }
    const path = `/user-vaults/${first.body.data.id}`
    expect((await app.send('GET', path, undefined, admin)).status).toBe(404)
    expect((await app.send('PATCH', path, changes, admin)).status).toBe(404)
    expect((await app.send('DELETE', path, undefined, admin)).status).toBe(404)
    expect((await app.send('GET', '/user-vaults', undefined, admin)).body.data.items).toEqual([])
    expect((await app.send('GET', path, undefined, alice)).status).toBe(200)
  })

  it('rejects invalid input without writing', async () => {
    const response = await app.send('POST', '/user-vaults', invalid, alice)
    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('VALIDATION_FAILED')
    const rows = await app.infrastructure.database.query('SELECT id FROM user_vaults')
    expect(rows.rows).toHaveLength(0)
  })

  it('hides a user vault owned by another user', async () => {
    const created = await app.send('POST', '/user-vaults', valid, alice)
    const id = created.body.data.id as string
    expect((await app.send('GET', `/user-vaults/${id}`, undefined, bob)).status).toBe(404)
    expect((await app.send('PATCH', `/user-vaults/${id}`, changes, bob)).status).toBe(404)
    expect((await app.send('DELETE', `/user-vaults/${id}`, undefined, bob)).status).toBe(404)
    const listed = await app.send('GET', '/user-vaults', undefined, bob)
    expect(listed.body.data.items).toHaveLength(0)
  })
})
