import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, type TestApp } from '../support/harness.js'

const alice = { 'x-mock-user': 'alice', 'x-mock-email': 'alice@example.test' }
const bob = { 'x-mock-user': 'bob', 'x-mock-email': 'bob@example.test' }
const valid = { provider: 'sample provider', displayName: 'sample displayName', encryptedCredentials: 'sample encryptedCredentials', calendarUrl: 'sample calendarUrl', color: 'sample color', syncMode: 'sample syncMode', readOnly: true, isEnabled: true, lastSyncedAt: 0, isEncrypted: true, encryptionNonce: 'sample encryptionNonce' }
const changes = { provider: 'changed provider' }
const invalid = { provider: 12345, displayName: 'sample displayName', encryptedCredentials: 'sample encryptedCredentials', calendarUrl: 'sample calendarUrl', color: 'sample color', syncMode: 'sample syncMode', readOnly: true, isEnabled: true, lastSyncedAt: 0, isEncrypted: true, encryptionNonce: 'sample encryptionNonce' }

describe('calendar-connections feature', () => {
  let app: TestApp

  beforeEach(async () => {
    app = await createTestApp({ dispatchOutbox: false })
  })

  afterEach(async () => {
    await app.close()
  })

  it('requires a session', async () => {
    const response = await app.send('GET', '/calendar-connections')
    expect(response.status).toBe(401)
    expect(response.body.error.code).toBe('UNAUTHENTICATED')
  })

  it('creates, reads, updates, lists and deletes a calendar connection', async () => {
    const created = await app.send('POST', '/calendar-connections', valid, alice)
    expect(created.status).toBe(201)
    expect(created.body.data).toMatchObject(valid)
    const id = created.body.data.id as string
    expect(created.headers.get('location')).toBe(`/calendar-connections/${id}`)

    const fetched = await app.send('GET', `/calendar-connections/${id}`, undefined, alice)
    expect(fetched.status).toBe(200)
    expect(fetched.body.data.ownerId).toBe('alice')

    const updated = await app.send('PATCH', `/calendar-connections/${id}`, changes, alice)
    expect(updated.status).toBe(200)
    expect(updated.body.data).toMatchObject(changes)

    const listed = await app.send('GET', '/calendar-connections?limit=10', undefined, alice)
    expect(listed.body.data.items).toHaveLength(1)
    expect(listed.body.data.items[0]).toMatchObject(changes)

    const removed = await app.send('DELETE', `/calendar-connections/${id}`, undefined, alice)
    expect(removed.status).toBe(204)
    const missing = await app.send('GET', `/calendar-connections/${id}`, undefined, alice)
    expect(missing.status).toBe(404)
  })

  it('rejects invalid input without writing', async () => {
    const response = await app.send('POST', '/calendar-connections', invalid, alice)
    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('VALIDATION_FAILED')
    const rows = await app.infrastructure.database.query('SELECT id FROM calendar_connections')
    expect(rows.rows).toHaveLength(0)
  })

  it('hides a calendar connection owned by another user', async () => {
    const created = await app.send('POST', '/calendar-connections', valid, alice)
    const id = created.body.data.id as string
    expect((await app.send('GET', `/calendar-connections/${id}`, undefined, bob)).status).toBe(404)
    expect((await app.send('PATCH', `/calendar-connections/${id}`, changes, bob)).status).toBe(404)
    expect((await app.send('DELETE', `/calendar-connections/${id}`, undefined, bob)).status).toBe(404)
    const listed = await app.send('GET', '/calendar-connections', undefined, bob)
    expect(listed.body.data.items).toHaveLength(0)
  })
  it('searches with scoped totals and facets and validates sort fields', async () => {
    await app.send('POST', '/calendar-connections', valid, alice)
    const response = await app.send('GET', '/calendar-connections/search?limit=1', undefined, alice)
    expect(response.status).toBe(200)
    expect(response.body.data.total).toBe(1)
    expect(response.body.data.items).toHaveLength(1)
    expect(response.body.data.facets.provider).toEqual([{ value: valid.provider, count: 1 }])
    expect(response.body.data.facets.syncMode).toEqual([{ value: valid.syncMode, count: 1 }])
    expect(response.body.data.facets.color).toEqual([{ value: valid.color, count: 1 }])
    const other = await app.send('GET', '/calendar-connections/search', undefined, bob)
    expect(other.body.data.total).toBe(0)
    expect((await app.send('GET', '/calendar-connections/search')).status).toBe(401)
    expect((await app.send('GET', '/calendar-connections/search?sort=ownerId', undefined, alice)).status).toBe(400)
    const wildcard = await app.send('GET', '/calendar-connections/search?q=%25', undefined, alice)
    expect(wildcard.body.data.total).toBe(0)
  })

})
