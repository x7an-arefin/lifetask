import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, type TestApp } from '../support/harness.js'

const alice = { 'x-mock-user': 'alice', 'x-mock-email': 'alice@example.test' }
const bob = { 'x-mock-user': 'bob', 'x-mock-email': 'bob@example.test' }
const valid = { habitId: 'sample habitId', logDate: 'sample logDate', weekKey: 'sample weekKey', count: 0, status: 'sample status', note: 'sample note', source: 'sample source', loggedAt: 0 }
const changes = { habitId: 'changed habitId' }
const invalid = { habitId: 12345, logDate: 'sample logDate', weekKey: 'sample weekKey', count: 0, status: 'sample status', note: 'sample note', source: 'sample source', loggedAt: 0 }

describe('habit-logs feature', () => {
  let app: TestApp

  beforeEach(async () => {
    app = await createTestApp({ dispatchOutbox: false })
  })

  afterEach(async () => {
    await app.close()
  })

  it('requires a session', async () => {
    const response = await app.send('GET', '/habit-logs')
    expect(response.status).toBe(401)
    expect(response.body.error.code).toBe('UNAUTHENTICATED')
  })

  it('creates, reads, updates, lists and deletes a habit log', async () => {
    const created = await app.send('POST', '/habit-logs', valid, alice)
    expect(created.status).toBe(201)
    expect(created.body.data).toMatchObject(valid)
    const id = created.body.data.id as string
    expect(created.headers.get('location')).toBe(`/habit-logs/${id}`)

    const fetched = await app.send('GET', `/habit-logs/${id}`, undefined, alice)
    expect(fetched.status).toBe(200)
    expect(fetched.body.data.ownerId).toBe('alice')

    const updated = await app.send('PATCH', `/habit-logs/${id}`, changes, alice)
    expect(updated.status).toBe(200)
    expect(updated.body.data).toMatchObject(changes)

    const listed = await app.send('GET', '/habit-logs?limit=10', undefined, alice)
    expect(listed.body.data.items).toHaveLength(1)
    expect(listed.body.data.items[0]).toMatchObject(changes)

    const removed = await app.send('DELETE', `/habit-logs/${id}`, undefined, alice)
    expect(removed.status).toBe(204)
    const missing = await app.send('GET', `/habit-logs/${id}`, undefined, alice)
    expect(missing.status).toBe(404)
  })

  it('rejects invalid input without writing', async () => {
    const response = await app.send('POST', '/habit-logs', invalid, alice)
    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('VALIDATION_FAILED')
    const rows = await app.infrastructure.database.query('SELECT id FROM habit_logs')
    expect(rows.rows).toHaveLength(0)
  })

  it('hides a habit log owned by another user', async () => {
    const created = await app.send('POST', '/habit-logs', valid, alice)
    const id = created.body.data.id as string
    expect((await app.send('GET', `/habit-logs/${id}`, undefined, bob)).status).toBe(404)
    expect((await app.send('PATCH', `/habit-logs/${id}`, changes, bob)).status).toBe(404)
    expect((await app.send('DELETE', `/habit-logs/${id}`, undefined, bob)).status).toBe(404)
    const listed = await app.send('GET', '/habit-logs', undefined, bob)
    expect(listed.body.data.items).toHaveLength(0)
  })
  it('searches with scoped totals and facets and validates sort fields', async () => {
    await app.send('POST', '/habit-logs', valid, alice)
    const response = await app.send('GET', '/habit-logs/search?limit=1', undefined, alice)
    expect(response.status).toBe(200)
    expect(response.body.data.total).toBe(1)
    expect(response.body.data.items).toHaveLength(1)
    expect(response.body.data.facets.habitId).toEqual([{ value: valid.habitId, count: 1 }])
    expect(response.body.data.facets.logDate).toEqual([{ value: valid.logDate, count: 1 }])
    expect(response.body.data.facets.weekKey).toEqual([{ value: valid.weekKey, count: 1 }])
    expect(response.body.data.facets.status).toEqual([{ value: valid.status, count: 1 }])
    expect(response.body.data.facets.source).toEqual([{ value: valid.source, count: 1 }])
    const other = await app.send('GET', '/habit-logs/search', undefined, bob)
    expect(other.body.data.total).toBe(0)
    expect((await app.send('GET', '/habit-logs/search')).status).toBe(401)
    expect((await app.send('GET', '/habit-logs/search?sort=ownerId', undefined, alice)).status).toBe(400)
    const wildcard = await app.send('GET', '/habit-logs/search?q=%25', undefined, alice)
    expect(wildcard.body.data.total).toBe(0)
  })

})
