import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, type TestApp } from '../support/harness.js'

const alice = { 'x-mock-user': 'alice', 'x-mock-email': 'alice@example.test' }
const bob = { 'x-mock-user': 'bob', 'x-mock-email': 'bob@example.test' }
const valid = { name: 'sample name', tokenPrefix: 'sample tokenPrefix', tokenHash: 'sample tokenHash', scopes: 'sample scopes', lastUsedAt: 0, expiresAt: 0, isRevoked: true, revokedAt: 0 }
const changes = { name: 'changed name' }
const invalid = { name: 12345, tokenPrefix: 'sample tokenPrefix', tokenHash: 'sample tokenHash', scopes: 'sample scopes', lastUsedAt: 0, expiresAt: 0, isRevoked: true, revokedAt: 0 }

describe('access-tokens feature', () => {
  let app: TestApp

  beforeEach(async () => {
    app = await createTestApp({ dispatchOutbox: false })
  })

  afterEach(async () => {
    await app.close()
  })

  it('requires a session', async () => {
    const response = await app.send('GET', '/access-tokens')
    expect(response.status).toBe(401)
    expect(response.body.error.code).toBe('UNAUTHENTICATED')
  })

  it('creates, reads, updates, lists and deletes a access token', async () => {
    const created = await app.send('POST', '/access-tokens', valid, alice)
    expect(created.status).toBe(201)
    expect(created.body.data).toMatchObject(valid)
    const duplicate = await app.send('POST', '/access-tokens', valid, alice)
    expect(duplicate.status).toBe(409)
    expect(duplicate.body.error.code).toBe('CONFLICT')
    const id = created.body.data.id as string
    expect(created.headers.get('location')).toBe(`/access-tokens/${id}`)

    const fetched = await app.send('GET', `/access-tokens/${id}`, undefined, alice)
    expect(fetched.status).toBe(200)
    expect(fetched.body.data.ownerId).toBe('alice')

    const updated = await app.send('PATCH', `/access-tokens/${id}`, changes, alice)
    expect(updated.status).toBe(200)
    expect(updated.body.data).toMatchObject(changes)

    const listed = await app.send('GET', '/access-tokens?limit=10', undefined, alice)
    expect(listed.body.data.items).toHaveLength(1)
    expect(listed.body.data.items[0]).toMatchObject(changes)

    const removed = await app.send('DELETE', `/access-tokens/${id}`, undefined, alice)
    expect(removed.status).toBe(204)
    const missing = await app.send('GET', `/access-tokens/${id}`, undefined, alice)
    expect(missing.status).toBe(404)
  })

  it('rejects invalid input without writing', async () => {
    const response = await app.send('POST', '/access-tokens', invalid, alice)
    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('VALIDATION_FAILED')
    const rows = await app.infrastructure.database.query('SELECT id FROM access_tokens')
    expect(rows.rows).toHaveLength(0)
  })

  it('hides a access token owned by another user', async () => {
    const created = await app.send('POST', '/access-tokens', valid, alice)
    const id = created.body.data.id as string
    expect((await app.send('GET', `/access-tokens/${id}`, undefined, bob)).status).toBe(404)
    expect((await app.send('PATCH', `/access-tokens/${id}`, changes, bob)).status).toBe(404)
    expect((await app.send('DELETE', `/access-tokens/${id}`, undefined, bob)).status).toBe(404)
    const listed = await app.send('GET', '/access-tokens', undefined, bob)
    expect(listed.body.data.items).toHaveLength(0)
  })
  it('searches with scoped totals and facets and validates sort fields', async () => {
    await app.send('POST', '/access-tokens', valid, alice)
    const response = await app.send('GET', '/access-tokens/search?limit=1', undefined, alice)
    expect(response.status).toBe(200)
    expect(response.body.data.total).toBe(1)
    expect(response.body.data.items).toHaveLength(1)
    expect(response.body.data.facets.scopes).toEqual([{ value: valid.scopes, count: 1 }])
    const other = await app.send('GET', '/access-tokens/search', undefined, bob)
    expect(other.body.data.total).toBe(0)
    expect((await app.send('GET', '/access-tokens/search')).status).toBe(401)
    expect((await app.send('GET', '/access-tokens/search?sort=ownerId', undefined, alice)).status).toBe(400)
    const wildcard = await app.send('GET', '/access-tokens/search?q=%25', undefined, alice)
    expect(wildcard.body.data.total).toBe(0)
  })

})
