import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, type TestApp } from '../support/harness.js'

const alice = { 'x-mock-user': 'alice', 'x-mock-email': 'alice@example.test' }
const bob = { 'x-mock-user': 'bob', 'x-mock-email': 'bob@example.test' }
const now = 1_800_000_000_000
const dayMs = 86_400_000

describe('crm-actions lifecycle', () => {
  let app: TestApp

  beforeEach(async () => {
    app = await createTestApp({ dispatchOutbox: false })
  })

  afterEach(async () => {
    await app.close()
  })

  it('requires authentication', async () => {
    expect((await app.send('GET', '/crm-actions/overdue')).status).toBe(401)
    expect((await app.send('GET', '/crm-actions/upcoming-birthdays')).status).toBe(401)
  })

  it('lists overdue contacts, logs reconnect advancing cadence and memory, and isolates users', async () => {
    const c = await app.send(
      'POST',
      '/contacts',
      {
        firstName: 'Maya',
        lastName: 'Lin',
        avatarColor: 'purple',
        category: 'close_friends',
        intention: 'maintain',
        reconnectCadence: 'every 2 weeks',
        reconnectIntervalDays: 14,
        lastConnectedAt: now - 20 * dayMs,
        nextReconnectAt: now - 6 * dayMs,
        customFieldsJson: '[]',
        isArchived: false,
        source: 'manual',
        isEncrypted: false
      },
      alice
    )
    expect(c.status).toBe(201)
    const contactId = c.body.data.id as string

    const overdue = await app.send('GET', '/crm-actions/overdue', undefined, alice)
    expect(overdue.status).toBe(200)
    expect(overdue.body.data.overdueCount).toBe(1)
    expect(overdue.body.data.items[0].overdueDays).toBe(6)

    expect((await app.send('POST', `/crm-actions/contacts/${contactId}/reconnect`, {}, bob)).status).toBe(404)

    const reconnected = await app.send(
      'POST',
      `/crm-actions/contacts/${contactId}/reconnect`,
      { memoryContent: 'Coffee at noon', kind: 'checkin', isHappyMemory: true },
      alice
    )
    expect(reconnected.status).toBe(200)
    expect(reconnected.body.data.intervalDays).toBe(14)
    expect(reconnected.body.data.nextReconnectAt).toBe(now + 14 * dayMs)
    expect(reconnected.body.data.memoryId).toBeTruthy()

    const afterOverdue = await app.send('GET', '/crm-actions/overdue', undefined, alice)
    expect(afterOverdue.body.data.overdueCount).toBe(0)
  })

  it('finds upcoming birthdays in both YYYY-MM-DD and --MM-DD formats', async () => {
    await app.send(
      'POST',
      '/contacts',
      {
        firstName: 'Sam',
        avatarColor: 'blue',
        category: 'family',
        intention: 'maintain',
        birthday: '1992-01-20',
        customFieldsJson: '[]',
        isArchived: false,
        source: 'manual',
        isEncrypted: false
      },
      alice
    )
    await app.send(
      'POST',
      '/contacts',
      {
        firstName: 'Nadia',
        avatarColor: 'teal',
        category: 'close_friends',
        intention: 'maintain',
        birthday: '--01-25',
        customFieldsJson: '[]',
        isArchived: false,
        source: 'manual',
        isEncrypted: false
      },
      alice
    )
    await app.send(
      'POST',
      '/contacts',
      {
        firstName: 'Later',
        avatarColor: 'gray',
        category: 'casual_friends',
        intention: 'okay_as_it_is',
        birthday: '1990-08-01',
        customFieldsJson: '[]',
        isArchived: false,
        source: 'manual',
        isEncrypted: false
      },
      alice
    )

    const upcoming = await app.send('GET', '/crm-actions/upcoming-birthdays?daysAhead=15', undefined, alice)
    expect(upcoming.status).toBe(200)
    expect(upcoming.body.data.items.map((i: { firstName: string; daysUntil: number }) => [i.firstName, i.daysUntil])).toEqual([
      ['Sam', 5],
      ['Nadia', 10]
    ])
  })
})
