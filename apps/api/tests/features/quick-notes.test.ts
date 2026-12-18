import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, type TestApp } from '../support/harness.js'

const alice = { 'x-mock-user': 'alice', 'x-mock-email': 'alice@example.test' }
const bob = { 'x-mock-user': 'bob', 'x-mock-email': 'bob@example.test' }
const valid = { content: 'sample content', lastPromotedTarget: 'sample lastPromotedTarget', lastPromotedId: 'sample lastPromotedId', lastPromotedAt: 0, revision: 1, isEncrypted: true, encryptionNonce: 'sample encryptionNonce' }
const changes = { content: 'changed content' }
const invalid = { content: 12345, lastPromotedTarget: 'sample lastPromotedTarget', lastPromotedId: 'sample lastPromotedId', lastPromotedAt: 0, revision: 1, isEncrypted: true, encryptionNonce: 'sample encryptionNonce' }

describe('quick-notes feature', () => {
  let app: TestApp

  beforeEach(async () => {
    app = await createTestApp({ dispatchOutbox: false })
  })

  afterEach(async () => {
    await app.close()
  })

  it('rejects stale revisions without overwriting a newer quick note', async () => {
    const created = await app.send('POST', '/quick-notes', valid, alice)
    const path = `/quick-notes/${created.body.data.id}`
    expect((await app.send('PATCH', path, { content: 'newer', revision: 2 }, alice)).status).toBe(200)
    expect((await app.send('PATCH', path, { content: 'stale', revision: 2 }, alice)).status).toBe(409)
    expect((await app.send('GET', path, undefined, alice)).body.data).toMatchObject({ content: 'newer', revision: 2 })
  })

  it('requires a session', async () => {
    const response = await app.send('GET', '/quick-notes')
    expect(response.status).toBe(401)
    expect(response.body.error.code).toBe('UNAUTHENTICATED')
  })

  it('creates, reads, updates, lists and deletes a quick note', async () => {
    const created = await app.send('POST', '/quick-notes', valid, alice)
    expect(created.status).toBe(201)
    expect(created.body.data).toMatchObject(valid)
    const id = created.body.data.id as string
    expect(created.headers.get('location')).toBe(`/quick-notes/${id}`)

    const fetched = await app.send('GET', `/quick-notes/${id}`, undefined, alice)
    expect(fetched.status).toBe(200)
    expect(fetched.body.data.ownerId).toBe('alice')

    const updated = await app.send('PATCH', `/quick-notes/${id}`, changes, alice)
    expect(updated.status).toBe(200)
    expect(updated.body.data).toMatchObject(changes)

    const listed = await app.send('GET', '/quick-notes?limit=10', undefined, alice)
    expect(listed.body.data.items).toHaveLength(1)
    expect(listed.body.data.items[0]).toMatchObject(changes)

    const removed = await app.send('DELETE', `/quick-notes/${id}`, undefined, alice)
    expect(removed.status).toBe(204)
    const missing = await app.send('GET', `/quick-notes/${id}`, undefined, alice)
    expect(missing.status).toBe(404)
  })

  it('rejects invalid input without writing', async () => {
    const response = await app.send('POST', '/quick-notes', invalid, alice)
    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('VALIDATION_FAILED')
    const rows = await app.infrastructure.database.query('SELECT id FROM quick_notes')
    expect(rows.rows).toHaveLength(0)
  })

  it('hides a quick note owned by another user', async () => {
    const created = await app.send('POST', '/quick-notes', valid, alice)
    const id = created.body.data.id as string
    expect((await app.send('GET', `/quick-notes/${id}`, undefined, bob)).status).toBe(404)
    expect((await app.send('PATCH', `/quick-notes/${id}`, changes, bob)).status).toBe(404)
    expect((await app.send('DELETE', `/quick-notes/${id}`, undefined, bob)).status).toBe(404)
    const listed = await app.send('GET', '/quick-notes', undefined, bob)
    expect(listed.body.data.items).toHaveLength(0)
  })
})
