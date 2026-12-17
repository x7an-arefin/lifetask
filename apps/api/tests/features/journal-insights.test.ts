import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, type TestApp } from '../support/harness.js'

const alice = { 'x-mock-user': 'alice', 'x-mock-email': 'alice@example.test' }
const bob = { 'x-mock-user': 'bob', 'x-mock-email': 'bob@example.test' }

describe('journal-insights lifecycle', () => {
  let app: TestApp

  beforeEach(async () => {
    app = await createTestApp({ dispatchOutbox: false })
  })

  afterEach(async () => {
    await app.close()
  })

  it('requires authentication', async () => {
    expect((await app.send('GET', '/journal-insights/stats')).status).toBe(401)
    expect((await app.send('POST', '/journal-insights/entries/today', {})).status).toBe(401)
    expect((await app.send('GET', '/journal-insights/memories')).status).toBe(401)
  })

  it('opens or creates today entry with default template and returns synced wellbeing', async () => {
    const tpl = await app.send(
      'POST',
      '/journal-templates',
      { name: 'Daily Reflection', content: 'Grateful for:\n', isDefault: true, isEncrypted: false },
      alice
    )
    expect(tpl.status).toBe(201)
    await app.send(
      'POST',
      '/habit-analytics/wellbeing/upsert',
      { checkinDate: '2027-01-15', moodScore: 5, energyScore: 4, stressScore: 1 },
      alice
    )

    const created = await app.send('POST', '/journal-insights/entries/today', {}, alice)
    expect(created.status).toBe(200)
    expect(created.body.data.created).toBe(true)
    expect(created.body.data.entry.content).toBe('Grateful for:\n')
    expect(created.body.data.wellbeing.moodScore).toBe(5)

    const reopened = await app.send('POST', '/journal-insights/entries/today', {}, alice)
    expect(reopened.status).toBe(200)
    expect(reopened.body.data.created).toBe(false)
    expect(reopened.body.data.entry.id).toBe(created.body.data.entry.id)
  })

  it('computes lifetime stats, streak, and filters happy memories by year', async () => {
    await app.send(
      'POST',
      '/journal-entries',
      { entryDate: '2026-12-31', yearMonth: '2026-12', year: '2026', title: 'NYE', content: 'Fireworks by the river', isHappyMemory: true, source: 'manual', wordCount: 4, isEncrypted: false },
      alice
    )
    await app.send(
      'POST',
      '/journal-entries',
      { entryDate: '2027-01-14', yearMonth: '2027-01', year: '2027', content: 'Quiet Thursday', isHappyMemory: false, source: 'manual', wordCount: 2, isEncrypted: false },
      alice
    )
    await app.send(
      'POST',
      '/journal-entries',
      { entryDate: '2027-01-15', yearMonth: '2027-01', year: '2027', title: 'Launch', content: 'Shipped the API cleanly', isHappyMemory: true, source: 'manual', wordCount: 4, isEncrypted: false },
      alice
    )
    await app.send(
      'POST',
      '/journal-entries',
      { entryDate: '2027-01-15', yearMonth: '2027-01', year: '2027', content: 'Bob entry', isHappyMemory: true, source: 'manual', wordCount: 2, isEncrypted: false },
      bob
    )

    const stats = await app.send('GET', '/journal-insights/stats?referenceDate=2027-01-15', undefined, alice)
    expect(stats.status).toBe(200)
    expect(stats.body.data).toMatchObject({ totalEntries: 3, totalMemories: 2, currentStreak: 2, monthsJournaling: 2 })

    const mem2026 = await app.send('GET', '/journal-insights/memories?year=2026', undefined, alice)
    expect(mem2026.status).toBe(200)
    expect(mem2026.body.data.total).toBe(1)
    expect(mem2026.body.data.items[0].excerpt).toBe('Fireworks by the river')
  })
})
