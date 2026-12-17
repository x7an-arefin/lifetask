import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, type TestApp } from '../support/harness.js'

const alice = { 'x-mock-user': 'alice', 'x-mock-email': 'alice@example.test' }
const bob = { 'x-mock-user': 'bob', 'x-mock-email': 'bob@example.test' }
const valid = { appearance: 'sample appearance', lightAccentColor: 'sample lightAccentColor', defaultTaskTimeBlockMinutes: 5, defaultFocusMinutes: 1, wipLimit: 0, highlightNextUrgent: true, showAreaBadges: true, timerBellEnabled: true, extractTaskLinks: true, dimSidebarWhenIdle: true, habitGridDensity: 'sample habitGridDensity', moodTimeframe: 'sample moodTimeframe', journalPinLocked: true, journalPinHash: 'sample journalPinHash', contactsPinLocked: true, contactsPinHash: 'sample contactsPinHash', syncMode: 'sample syncMode', syncServerUrl: 'sample syncServerUrl', weatherLocation: 'sample weatherLocation', weatherUnit: 'sample weatherUnit', timezone: 'sample timezone' }
const changes = { appearance: 'changed appearance' }
const invalid = { appearance: 12345, lightAccentColor: 'sample lightAccentColor', defaultTaskTimeBlockMinutes: 5, defaultFocusMinutes: 1, wipLimit: 0, highlightNextUrgent: true, showAreaBadges: true, timerBellEnabled: true, extractTaskLinks: true, dimSidebarWhenIdle: true, habitGridDensity: 'sample habitGridDensity', moodTimeframe: 'sample moodTimeframe', journalPinLocked: true, journalPinHash: 'sample journalPinHash', contactsPinLocked: true, contactsPinHash: 'sample contactsPinHash', syncMode: 'sample syncMode', syncServerUrl: 'sample syncServerUrl', weatherLocation: 'sample weatherLocation', weatherUnit: 'sample weatherUnit', timezone: 'sample timezone' }

describe('user-preferences feature', () => {
  let app: TestApp

  beforeEach(async () => {
    app = await createTestApp({ dispatchOutbox: false })
  })

  afterEach(async () => {
    await app.close()
  })

  it('requires a session', async () => {
    const response = await app.send('GET', '/user-preferences')
    expect(response.status).toBe(401)
    expect(response.body.error.code).toBe('UNAUTHENTICATED')
  })

  it('creates, reads, updates, lists and deletes a user preference', async () => {
    const created = await app.send('POST', '/user-preferences', valid, alice)
    expect(created.status).toBe(201)
    expect(created.body.data).toMatchObject(valid)
    const id = created.body.data.id as string
    expect(created.headers.get('location')).toBe(`/user-preferences/${id}`)

    const fetched = await app.send('GET', `/user-preferences/${id}`, undefined, alice)
    expect(fetched.status).toBe(200)
    expect(fetched.body.data.ownerId).toBe('alice')

    const updated = await app.send('PATCH', `/user-preferences/${id}`, changes, alice)
    expect(updated.status).toBe(200)
    expect(updated.body.data).toMatchObject(changes)

    const listed = await app.send('GET', '/user-preferences?limit=10', undefined, alice)
    expect(listed.body.data.items).toHaveLength(1)
    expect(listed.body.data.items[0]).toMatchObject(changes)

    const removed = await app.send('DELETE', `/user-preferences/${id}`, undefined, alice)
    expect(removed.status).toBe(204)
    const missing = await app.send('GET', `/user-preferences/${id}`, undefined, alice)
    expect(missing.status).toBe(404)
  })

  it('rejects invalid input without writing', async () => {
    const response = await app.send('POST', '/user-preferences', invalid, alice)
    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('VALIDATION_FAILED')
    const rows = await app.infrastructure.database.query('SELECT id FROM user_preferences')
    expect(rows.rows).toHaveLength(0)
  })

  it('hides a user preference owned by another user', async () => {
    const created = await app.send('POST', '/user-preferences', valid, alice)
    const id = created.body.data.id as string
    expect((await app.send('GET', `/user-preferences/${id}`, undefined, bob)).status).toBe(404)
    expect((await app.send('PATCH', `/user-preferences/${id}`, changes, bob)).status).toBe(404)
    expect((await app.send('DELETE', `/user-preferences/${id}`, undefined, bob)).status).toBe(404)
    const listed = await app.send('GET', '/user-preferences', undefined, bob)
    expect(listed.body.data.items).toHaveLength(0)
  })
})
