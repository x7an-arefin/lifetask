import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, type TestApp } from '../support/harness.js'

const alice = { 'x-mock-user': 'alice', 'x-mock-email': 'alice@example.test' }
const bob = { 'x-mock-user': 'bob', 'x-mock-email': 'bob@example.test' }
const valid = { areaId: 'sample areaId', goalId: 'sample goalId', title: 'sample title', description: 'sample description', extractedLinksJson: 'sample extractedLinksJson', status: 'sample status', motivation: 'sample motivation', eisenhowerQuadrant: 'sample eisenhowerQuadrant', isImportant: true, isUrgent: true, plannedDate: 'sample plannedDate', priority: -100, agedFromAt: 0, estimateMinutes: 1, progressPercent: 0, scheduledDate: 'sample scheduledDate', surfacedAt: 0, justCameUp: true, isPinned: true, isCompleted: true, completedAt: 0, recurrenceRule: 'sample recurrenceRule', source: 'sample source', sourceId: 'sample sourceId', sortOrder: 0, isEncrypted: true, encryptionNonce: 'sample encryptionNonce' }
const changes = { areaId: 'changed areaId' }
const invalid = { areaId: 12345, goalId: 'sample goalId', title: 'sample title', description: 'sample description', extractedLinksJson: 'sample extractedLinksJson', status: 'sample status', motivation: 'sample motivation', eisenhowerQuadrant: 'sample eisenhowerQuadrant', isImportant: true, isUrgent: true, plannedDate: 'sample plannedDate', priority: -100, agedFromAt: 0, estimateMinutes: 1, progressPercent: 0, scheduledDate: 'sample scheduledDate', surfacedAt: 0, justCameUp: true, isPinned: true, isCompleted: true, completedAt: 0, recurrenceRule: 'sample recurrenceRule', source: 'sample source', sourceId: 'sample sourceId', sortOrder: 0, isEncrypted: true, encryptionNonce: 'sample encryptionNonce' }

describe('tasks feature', () => {
  let app: TestApp

  beforeEach(async () => {
    app = await createTestApp({ dispatchOutbox: false })
  })

  afterEach(async () => {
    await app.close()
  })

  it('requires a session', async () => {
    const response = await app.send('GET', '/tasks')
    expect(response.status).toBe(401)
    expect(response.body.error.code).toBe('UNAUTHENTICATED')
  })

  it('creates, reads, updates, lists and deletes a task', async () => {
    const created = await app.send('POST', '/tasks', valid, alice)
    expect(created.status).toBe(201)
    expect(created.body.data).toMatchObject(valid)
    const id = created.body.data.id as string
    expect(created.headers.get('location')).toBe(`/tasks/${id}`)

    const fetched = await app.send('GET', `/tasks/${id}`, undefined, alice)
    expect(fetched.status).toBe(200)
    expect(fetched.body.data.ownerId).toBe('alice')

    const updated = await app.send('PATCH', `/tasks/${id}`, changes, alice)
    expect(updated.status).toBe(200)
    expect(updated.body.data).toMatchObject(changes)

    const listed = await app.send('GET', '/tasks?limit=10', undefined, alice)
    expect(listed.body.data.items).toHaveLength(1)
    expect(listed.body.data.items[0]).toMatchObject(changes)

    const removed = await app.send('DELETE', `/tasks/${id}`, undefined, alice)
    expect(removed.status).toBe(204)
    const missing = await app.send('GET', `/tasks/${id}`, undefined, alice)
    expect(missing.status).toBe(404)
  })

  it('rejects invalid input without writing', async () => {
    const response = await app.send('POST', '/tasks', invalid, alice)
    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('VALIDATION_FAILED')
    const rows = await app.infrastructure.database.query('SELECT id FROM tasks')
    expect(rows.rows).toHaveLength(0)
  })

  it('hides a task owned by another user', async () => {
    const created = await app.send('POST', '/tasks', valid, alice)
    const id = created.body.data.id as string
    expect((await app.send('GET', `/tasks/${id}`, undefined, bob)).status).toBe(404)
    expect((await app.send('PATCH', `/tasks/${id}`, changes, bob)).status).toBe(404)
    expect((await app.send('DELETE', `/tasks/${id}`, undefined, bob)).status).toBe(404)
    const listed = await app.send('GET', '/tasks', undefined, bob)
    expect(listed.body.data.items).toHaveLength(0)
  })
  it('searches with scoped totals and facets and validates sort fields', async () => {
    await app.send('POST', '/tasks', valid, alice)
    const response = await app.send('GET', '/tasks/search?limit=1', undefined, alice)
    expect(response.status).toBe(200)
    expect(response.body.data.total).toBe(1)
    expect(response.body.data.items).toHaveLength(1)
    expect(response.body.data.facets.areaId).toEqual([{ value: valid.areaId, count: 1 }])
    expect(response.body.data.facets.goalId).toEqual([{ value: valid.goalId, count: 1 }])
    expect(response.body.data.facets.status).toEqual([{ value: valid.status, count: 1 }])
    expect(response.body.data.facets.motivation).toEqual([{ value: valid.motivation, count: 1 }])
    expect(response.body.data.facets.eisenhowerQuadrant).toEqual([{ value: valid.eisenhowerQuadrant, count: 1 }])
    expect(response.body.data.facets.plannedDate).toEqual([{ value: valid.plannedDate, count: 1 }])
    expect(response.body.data.facets.scheduledDate).toEqual([{ value: valid.scheduledDate, count: 1 }])
    expect(response.body.data.facets.source).toEqual([{ value: valid.source, count: 1 }])
    const other = await app.send('GET', '/tasks/search', undefined, bob)
    expect(other.body.data.total).toBe(0)
    expect((await app.send('GET', '/tasks/search')).status).toBe(401)
    expect((await app.send('GET', '/tasks/search?sort=ownerId', undefined, alice)).status).toBe(400)
    const wildcard = await app.send('GET', '/tasks/search?q=%25', undefined, alice)
    expect(wildcard.body.data.total).toBe(0)
  })

})
