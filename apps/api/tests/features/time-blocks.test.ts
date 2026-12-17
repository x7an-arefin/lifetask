import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, type TestApp } from '../support/harness.js'

const alice = { 'x-mock-user': 'alice', 'x-mock-email': 'alice@example.test' }
const bob = { 'x-mock-user': 'bob', 'x-mock-email': 'bob@example.test' }
const valid = { itemType: 'sample itemType', itemId: 'sample itemId', title: 'sample title', blockDate: 'sample blockDate', startMinute: 0, durationMinutes: 5, color: 'sample color', status: 'sample status', isEncrypted: true, encryptionNonce: 'sample encryptionNonce' }
const changes = { itemType: 'changed itemType' }
const invalid = { itemType: 12345, itemId: 'sample itemId', title: 'sample title', blockDate: 'sample blockDate', startMinute: 0, durationMinutes: 5, color: 'sample color', status: 'sample status', isEncrypted: true, encryptionNonce: 'sample encryptionNonce' }

describe('time-blocks feature', () => {
  let app: TestApp

  beforeEach(async () => {
    app = await createTestApp({ dispatchOutbox: false })
  })

  afterEach(async () => {
    await app.close()
  })

  it('requires a session', async () => {
    const response = await app.send('GET', '/time-blocks')
    expect(response.status).toBe(401)
    expect(response.body.error.code).toBe('UNAUTHENTICATED')
  })

  it('creates, reads, updates, lists and deletes a time block', async () => {
    const created = await app.send('POST', '/time-blocks', valid, alice)
    expect(created.status).toBe(201)
    expect(created.body.data).toMatchObject(valid)
    const id = created.body.data.id as string
    expect(created.headers.get('location')).toBe(`/time-blocks/${id}`)

    const fetched = await app.send('GET', `/time-blocks/${id}`, undefined, alice)
    expect(fetched.status).toBe(200)
    expect(fetched.body.data.ownerId).toBe('alice')

    const updated = await app.send('PATCH', `/time-blocks/${id}`, changes, alice)
    expect(updated.status).toBe(200)
    expect(updated.body.data).toMatchObject(changes)

    const listed = await app.send('GET', '/time-blocks?limit=10', undefined, alice)
    expect(listed.body.data.items).toHaveLength(1)
    expect(listed.body.data.items[0]).toMatchObject(changes)

    const removed = await app.send('DELETE', `/time-blocks/${id}`, undefined, alice)
    expect(removed.status).toBe(204)
    const missing = await app.send('GET', `/time-blocks/${id}`, undefined, alice)
    expect(missing.status).toBe(404)
  })

  it('rejects invalid input without writing', async () => {
    const response = await app.send('POST', '/time-blocks', invalid, alice)
    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('VALIDATION_FAILED')
    const rows = await app.infrastructure.database.query('SELECT id FROM time_blocks')
    expect(rows.rows).toHaveLength(0)
  })

  it('hides a time block owned by another user', async () => {
    const created = await app.send('POST', '/time-blocks', valid, alice)
    const id = created.body.data.id as string
    expect((await app.send('GET', `/time-blocks/${id}`, undefined, bob)).status).toBe(404)
    expect((await app.send('PATCH', `/time-blocks/${id}`, changes, bob)).status).toBe(404)
    expect((await app.send('DELETE', `/time-blocks/${id}`, undefined, bob)).status).toBe(404)
    const listed = await app.send('GET', '/time-blocks', undefined, bob)
    expect(listed.body.data.items).toHaveLength(0)
  })
  it('searches with scoped totals and facets and validates sort fields', async () => {
    await app.send('POST', '/time-blocks', valid, alice)
    const response = await app.send('GET', '/time-blocks/search?limit=1', undefined, alice)
    expect(response.status).toBe(200)
    expect(response.body.data.total).toBe(1)
    expect(response.body.data.items).toHaveLength(1)
    expect(response.body.data.facets.blockDate).toEqual([{ value: valid.blockDate, count: 1 }])
    expect(response.body.data.facets.itemType).toEqual([{ value: valid.itemType, count: 1 }])
    expect(response.body.data.facets.itemId).toEqual([{ value: valid.itemId, count: 1 }])
    expect(response.body.data.facets.status).toEqual([{ value: valid.status, count: 1 }])
    const other = await app.send('GET', '/time-blocks/search', undefined, bob)
    expect(other.body.data.total).toBe(0)
    expect((await app.send('GET', '/time-blocks/search')).status).toBe(401)
    expect((await app.send('GET', '/time-blocks/search?sort=ownerId', undefined, alice)).status).toBe(400)
    const wildcard = await app.send('GET', '/time-blocks/search?q=%25', undefined, alice)
    expect(wildcard.body.data.total).toBe(0)
  })

})
