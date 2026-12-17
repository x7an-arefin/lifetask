import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, type TestApp } from '../support/harness.js'

const alice = { 'x-mock-user': 'alice', 'x-mock-email': 'alice@example.test' }
const bob = { 'x-mock-user': 'bob', 'x-mock-email': 'bob@example.test' }
const valid = { entryDate: 'sample entryDate', yearMonth: 'sample yearMonth', year: 'sample year', title: 'sample title', content: 'sample content', isHappyMemory: true, happyMemoryExcerpt: 'sample happyMemoryExcerpt', templateId: 'sample templateId', source: 'sample source', sourceId: 'sample sourceId', wordCount: 0, isEncrypted: true, encryptionNonce: 'sample encryptionNonce' }
const changes = { entryDate: 'changed entryDate' }
const invalid = { entryDate: 12345, yearMonth: 'sample yearMonth', year: 'sample year', title: 'sample title', content: 'sample content', isHappyMemory: true, happyMemoryExcerpt: 'sample happyMemoryExcerpt', templateId: 'sample templateId', source: 'sample source', sourceId: 'sample sourceId', wordCount: 0, isEncrypted: true, encryptionNonce: 'sample encryptionNonce' }

describe('journal-entries feature', () => {
  let app: TestApp

  beforeEach(async () => {
    app = await createTestApp({ dispatchOutbox: false })
  })

  afterEach(async () => {
    await app.close()
  })

  it('requires a session', async () => {
    const response = await app.send('GET', '/journal-entries')
    expect(response.status).toBe(401)
    expect(response.body.error.code).toBe('UNAUTHENTICATED')
  })

  it('creates, reads, updates, lists and deletes a journal entry', async () => {
    const created = await app.send('POST', '/journal-entries', valid, alice)
    expect(created.status).toBe(201)
    expect(created.body.data).toMatchObject(valid)
    const id = created.body.data.id as string
    expect(created.headers.get('location')).toBe(`/journal-entries/${id}`)

    const fetched = await app.send('GET', `/journal-entries/${id}`, undefined, alice)
    expect(fetched.status).toBe(200)
    expect(fetched.body.data.ownerId).toBe('alice')

    const updated = await app.send('PATCH', `/journal-entries/${id}`, changes, alice)
    expect(updated.status).toBe(200)
    expect(updated.body.data).toMatchObject(changes)

    const listed = await app.send('GET', '/journal-entries?limit=10', undefined, alice)
    expect(listed.body.data.items).toHaveLength(1)
    expect(listed.body.data.items[0]).toMatchObject(changes)

    const removed = await app.send('DELETE', `/journal-entries/${id}`, undefined, alice)
    expect(removed.status).toBe(204)
    const missing = await app.send('GET', `/journal-entries/${id}`, undefined, alice)
    expect(missing.status).toBe(404)
  })

  it('rejects invalid input without writing', async () => {
    const response = await app.send('POST', '/journal-entries', invalid, alice)
    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('VALIDATION_FAILED')
    const rows = await app.infrastructure.database.query('SELECT id FROM journal_entries')
    expect(rows.rows).toHaveLength(0)
  })

  it('hides a journal entry owned by another user', async () => {
    const created = await app.send('POST', '/journal-entries', valid, alice)
    const id = created.body.data.id as string
    expect((await app.send('GET', `/journal-entries/${id}`, undefined, bob)).status).toBe(404)
    expect((await app.send('PATCH', `/journal-entries/${id}`, changes, bob)).status).toBe(404)
    expect((await app.send('DELETE', `/journal-entries/${id}`, undefined, bob)).status).toBe(404)
    const listed = await app.send('GET', '/journal-entries', undefined, bob)
    expect(listed.body.data.items).toHaveLength(0)
  })
  it('searches with scoped totals and facets and validates sort fields', async () => {
    await app.send('POST', '/journal-entries', valid, alice)
    const response = await app.send('GET', '/journal-entries/search?limit=1', undefined, alice)
    expect(response.status).toBe(200)
    expect(response.body.data.total).toBe(1)
    expect(response.body.data.items).toHaveLength(1)
    expect(response.body.data.facets.entryDate).toEqual([{ value: valid.entryDate, count: 1 }])
    expect(response.body.data.facets.yearMonth).toEqual([{ value: valid.yearMonth, count: 1 }])
    expect(response.body.data.facets.year).toEqual([{ value: valid.year, count: 1 }])
    expect(response.body.data.facets.source).toEqual([{ value: valid.source, count: 1 }])
    const other = await app.send('GET', '/journal-entries/search', undefined, bob)
    expect(other.body.data.total).toBe(0)
    expect((await app.send('GET', '/journal-entries/search')).status).toBe(401)
    expect((await app.send('GET', '/journal-entries/search?sort=ownerId', undefined, alice)).status).toBe(400)
    const wildcard = await app.send('GET', '/journal-entries/search?q=%25', undefined, alice)
    expect(wildcard.body.data.total).toBe(0)
  })

})
