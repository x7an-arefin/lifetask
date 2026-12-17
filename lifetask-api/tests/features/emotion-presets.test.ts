import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, type TestApp } from '../support/harness.js'

const alice = { 'x-mock-user': 'alice', 'x-mock-email': 'alice@example.test' }
const bob = { 'x-mock-user': 'bob', 'x-mock-email': 'bob@example.test' }
const valid = { slug: 'sample slug', name: 'sample name', category: 'sample category', valence: 'sample valence', intensity: 1, emoji: 'sample emoji', sortOrder: 1 }
const changes = { slug: 'changed slug' }
const invalid = { slug: 12345, name: 'sample name', category: 'sample category', valence: 'sample valence', intensity: 1, emoji: 'sample emoji', sortOrder: 1 }

describe('emotion-presets feature', () => {
  let app: TestApp

  beforeEach(async () => {
    app = await createTestApp({ dispatchOutbox: false })
  })

  afterEach(async () => {
    await app.close()
  })

  it('allows anonymous reads while protecting writes', async () => {
    expect((await app.send('GET', '/emotion-presets')).status).toBe(200)
    expect((await app.send('POST', '/emotion-presets', valid)).status).toBe(401)
  })

  it('creates, reads, updates, lists and deletes a emotion preset', async () => {
    const created = await app.send('POST', '/emotion-presets', valid, alice)
    expect(created.status).toBe(201)
    expect(created.body.data).toMatchObject(valid)
    const duplicate = await app.send('POST', '/emotion-presets', valid, alice)
    expect(duplicate.status).toBe(409)
    expect(duplicate.body.error.code).toBe('CONFLICT')
    const id = created.body.data.id as string
    expect(created.headers.get('location')).toBe(`/emotion-presets/${id}`)

    const lookup = await app.send('GET', `/emotion-presets/${encodeURIComponent(String(valid.slug))}`, undefined, alice)
    expect(lookup.status).toBe(200)
    expect(lookup.body.data.id).toBe(id)

    const fetched = await app.send('GET', `/emotion-presets/${id}`, undefined, alice)
    expect(fetched.status).toBe(200)
    expect(fetched.body.data.ownerId).toBe('alice')

    const updated = await app.send('PATCH', `/emotion-presets/${id}`, changes, alice)
    expect(updated.status).toBe(200)
    expect(updated.body.data).toMatchObject(changes)

    const listed = await app.send('GET', '/emotion-presets?limit=10', undefined, alice)
    expect(listed.body.data.items).toHaveLength(1)
    expect(listed.body.data.items[0]).toMatchObject(changes)

    const removed = await app.send('DELETE', `/emotion-presets/${id}`, undefined, alice)
    expect(removed.status).toBe(204)
    const missing = await app.send('GET', `/emotion-presets/${id}`, undefined, alice)
    expect(missing.status).toBe(404)
  })

  it('rejects invalid input without writing', async () => {
    const response = await app.send('POST', '/emotion-presets', invalid, alice)
    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('VALIDATION_FAILED')
    const rows = await app.infrastructure.database.query('SELECT id FROM emotion_presets')
    expect(rows.rows).toHaveLength(0)
  })

  it('protects writes to a emotion preset owned by another user', async () => {
    const created = await app.send('POST', '/emotion-presets', valid, alice)
    const id = created.body.data.id as string
    expect((await app.send('GET', `/emotion-presets/${id}`, undefined, bob)).status).toBe(200)
    expect((await app.send('PATCH', `/emotion-presets/${id}`, changes, bob)).status).toBe(404)
    expect((await app.send('DELETE', `/emotion-presets/${id}`, undefined, bob)).status).toBe(404)
    const listed = await app.send('GET', '/emotion-presets', undefined, bob)
    expect(listed.body.data.items).toHaveLength(1)
  })
  it('searches with scoped totals and facets and validates sort fields', async () => {
    await app.send('POST', '/emotion-presets', valid, alice)
    const response = await app.send('GET', '/emotion-presets/search?limit=1', undefined, alice)
    expect(response.status).toBe(200)
    expect(response.body.data.total).toBe(1)
    expect(response.body.data.items).toHaveLength(1)
    expect(response.body.data.facets.category).toEqual([{ value: valid.category, count: 1 }])
    expect(response.body.data.facets.valence).toEqual([{ value: valid.valence, count: 1 }])
    const other = await app.send('GET', '/emotion-presets/search', undefined, bob)
    expect(other.body.data.total).toBe(1)
    expect((await app.send('GET', '/emotion-presets/search')).status).toBe(200)
    expect((await app.send('GET', '/emotion-presets/search?sort=ownerId', undefined, alice)).status).toBe(400)
    const wildcard = await app.send('GET', '/emotion-presets/search?q=%25', undefined, alice)
    expect(wildcard.body.data.total).toBe(0)
  })

})
