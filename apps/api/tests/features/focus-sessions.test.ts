import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, type TestApp } from '../support/harness.js'

const alice = { 'x-mock-user': 'alice', 'x-mock-email': 'alice@example.test' }
const bob = { 'x-mock-user': 'bob', 'x-mock-email': 'bob@example.test' }
const valid = { taskId: 'sample taskId', areaId: 'sample areaId', durationMinutes: 1, status: 'sample status', startedAt: 0, endsAt: 0, pausedRemainingMs: 0, endedAt: 0, deviceLabel: 'sample deviceLabel', bellEnabled: true }
const changes = { taskId: 'changed taskId' }
const invalid = { taskId: 12345, areaId: 'sample areaId', durationMinutes: 1, status: 'sample status', startedAt: 0, endsAt: 0, pausedRemainingMs: 0, endedAt: 0, deviceLabel: 'sample deviceLabel', bellEnabled: true }

describe('focus-sessions feature', () => {
  let app: TestApp

  beforeEach(async () => {
    app = await createTestApp({ dispatchOutbox: false })
  })

  afterEach(async () => {
    await app.close()
  })

  it('requires a session', async () => {
    const response = await app.send('GET', '/focus-sessions')
    expect(response.status).toBe(401)
    expect(response.body.error.code).toBe('UNAUTHENTICATED')
  })

  it('creates, reads, updates, lists and deletes a focus session', async () => {
    const created = await app.send('POST', '/focus-sessions', valid, alice)
    expect(created.status).toBe(201)
    expect(created.body.data).toMatchObject(valid)
    const id = created.body.data.id as string
    expect(created.headers.get('location')).toBe(`/focus-sessions/${id}`)

    const fetched = await app.send('GET', `/focus-sessions/${id}`, undefined, alice)
    expect(fetched.status).toBe(200)
    expect(fetched.body.data.ownerId).toBe('alice')

    const updated = await app.send('PATCH', `/focus-sessions/${id}`, changes, alice)
    expect(updated.status).toBe(200)
    expect(updated.body.data).toMatchObject(changes)

    const listed = await app.send('GET', '/focus-sessions?limit=10', undefined, alice)
    expect(listed.body.data.items).toHaveLength(1)
    expect(listed.body.data.items[0]).toMatchObject(changes)

    const removed = await app.send('DELETE', `/focus-sessions/${id}`, undefined, alice)
    expect(removed.status).toBe(204)
    const missing = await app.send('GET', `/focus-sessions/${id}`, undefined, alice)
    expect(missing.status).toBe(404)
  })

  it('rejects invalid input without writing', async () => {
    const response = await app.send('POST', '/focus-sessions', invalid, alice)
    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('VALIDATION_FAILED')
    const rows = await app.infrastructure.database.query('SELECT id FROM focus_sessions')
    expect(rows.rows).toHaveLength(0)
  })

  it('hides a focus session owned by another user', async () => {
    const created = await app.send('POST', '/focus-sessions', valid, alice)
    const id = created.body.data.id as string
    expect((await app.send('GET', `/focus-sessions/${id}`, undefined, bob)).status).toBe(404)
    expect((await app.send('PATCH', `/focus-sessions/${id}`, changes, bob)).status).toBe(404)
    expect((await app.send('DELETE', `/focus-sessions/${id}`, undefined, bob)).status).toBe(404)
    const listed = await app.send('GET', '/focus-sessions', undefined, bob)
    expect(listed.body.data.items).toHaveLength(0)
  })
  it('searches with scoped totals and facets and validates sort fields', async () => {
    await app.send('POST', '/focus-sessions', valid, alice)
    const response = await app.send('GET', '/focus-sessions/search?limit=1', undefined, alice)
    expect(response.status).toBe(200)
    expect(response.body.data.total).toBe(1)
    expect(response.body.data.items).toHaveLength(1)
    expect(response.body.data.facets.taskId).toEqual([{ value: valid.taskId, count: 1 }])
    expect(response.body.data.facets.areaId).toEqual([{ value: valid.areaId, count: 1 }])
    expect(response.body.data.facets.status).toEqual([{ value: valid.status, count: 1 }])
    const other = await app.send('GET', '/focus-sessions/search', undefined, bob)
    expect(other.body.data.total).toBe(0)
    expect((await app.send('GET', '/focus-sessions/search')).status).toBe(401)
    expect((await app.send('GET', '/focus-sessions/search?sort=ownerId', undefined, alice)).status).toBe(400)
    const wildcard = await app.send('GET', '/focus-sessions/search?q=%25', undefined, alice)
    expect(wildcard.body.data.total).toBe(0)
  })

})
