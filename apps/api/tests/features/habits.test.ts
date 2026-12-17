import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, type TestApp } from '../support/harness.js'

const alice = { 'x-mock-user': 'alice', 'x-mock-email': 'alice@example.test' }
const bob = { 'x-mock-user': 'bob', 'x-mock-email': 'bob@example.test' }
const valid = { groupId: 'sample groupId', name: 'sample name', description: 'sample description', color: 'sample color', period: 'sample period', trackingMode: 'sample trackingMode', targetCount: 1, polarity: 'sample polarity', daysOfWeek: 'sample daysOfWeek', scheduledTime: 'sample scheduledTime', timeNeededMinutes: 1, reminderTimesJson: 'sample reminderTimesJson', currentStreak: 0, recordStreak: 0, isArchived: true, sortOrder: 0, isEncrypted: true, encryptionNonce: 'sample encryptionNonce' }
const changes = { groupId: 'changed groupId' }
const invalid = { groupId: 'sample groupId', name: 12345, description: 'sample description', color: 'sample color', period: 'sample period', trackingMode: 'sample trackingMode', targetCount: 1, polarity: 'sample polarity', daysOfWeek: 'sample daysOfWeek', scheduledTime: 'sample scheduledTime', timeNeededMinutes: 1, reminderTimesJson: 'sample reminderTimesJson', currentStreak: 0, recordStreak: 0, isArchived: true, sortOrder: 0, isEncrypted: true, encryptionNonce: 'sample encryptionNonce' }

describe('habits feature', () => {
  let app: TestApp

  beforeEach(async () => {
    app = await createTestApp({ dispatchOutbox: false })
  })

  afterEach(async () => {
    await app.close()
  })

  it('requires a session', async () => {
    const response = await app.send('GET', '/habits')
    expect(response.status).toBe(401)
    expect(response.body.error.code).toBe('UNAUTHENTICATED')
  })

  it('creates, reads, updates, lists and deletes a habit', async () => {
    const created = await app.send('POST', '/habits', valid, alice)
    expect(created.status).toBe(201)
    expect(created.body.data).toMatchObject(valid)
    const id = created.body.data.id as string
    expect(created.headers.get('location')).toBe(`/habits/${id}`)

    const fetched = await app.send('GET', `/habits/${id}`, undefined, alice)
    expect(fetched.status).toBe(200)
    expect(fetched.body.data.ownerId).toBe('alice')

    const updated = await app.send('PATCH', `/habits/${id}`, changes, alice)
    expect(updated.status).toBe(200)
    expect(updated.body.data).toMatchObject(changes)

    const listed = await app.send('GET', '/habits?limit=10', undefined, alice)
    expect(listed.body.data.items).toHaveLength(1)
    expect(listed.body.data.items[0]).toMatchObject(changes)

    const removed = await app.send('DELETE', `/habits/${id}`, undefined, alice)
    expect(removed.status).toBe(204)
    const missing = await app.send('GET', `/habits/${id}`, undefined, alice)
    expect(missing.status).toBe(404)
  })

  it('rejects invalid input without writing', async () => {
    const response = await app.send('POST', '/habits', invalid, alice)
    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('VALIDATION_FAILED')
    const rows = await app.infrastructure.database.query('SELECT id FROM habits')
    expect(rows.rows).toHaveLength(0)
  })

  it('hides a habit owned by another user', async () => {
    const created = await app.send('POST', '/habits', valid, alice)
    const id = created.body.data.id as string
    expect((await app.send('GET', `/habits/${id}`, undefined, bob)).status).toBe(404)
    expect((await app.send('PATCH', `/habits/${id}`, changes, bob)).status).toBe(404)
    expect((await app.send('DELETE', `/habits/${id}`, undefined, bob)).status).toBe(404)
    const listed = await app.send('GET', '/habits', undefined, bob)
    expect(listed.body.data.items).toHaveLength(0)
  })
  it('searches with scoped totals and facets and validates sort fields', async () => {
    await app.send('POST', '/habits', valid, alice)
    const response = await app.send('GET', '/habits/search?limit=1', undefined, alice)
    expect(response.status).toBe(200)
    expect(response.body.data.total).toBe(1)
    expect(response.body.data.items).toHaveLength(1)
    expect(response.body.data.facets.groupId).toEqual([{ value: valid.groupId, count: 1 }])
    expect(response.body.data.facets.period).toEqual([{ value: valid.period, count: 1 }])
    expect(response.body.data.facets.trackingMode).toEqual([{ value: valid.trackingMode, count: 1 }])
    expect(response.body.data.facets.polarity).toEqual([{ value: valid.polarity, count: 1 }])
    expect(response.body.data.facets.color).toEqual([{ value: valid.color, count: 1 }])
    const other = await app.send('GET', '/habits/search', undefined, bob)
    expect(other.body.data.total).toBe(0)
    expect((await app.send('GET', '/habits/search')).status).toBe(401)
    expect((await app.send('GET', '/habits/search?sort=ownerId', undefined, alice)).status).toBe(400)
    const wildcard = await app.send('GET', '/habits/search?q=%25', undefined, alice)
    expect(wildcard.body.data.total).toBe(0)
  })

})
