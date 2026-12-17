import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, type TestApp } from '../support/harness.js'

const alice = { 'x-mock-user': 'alice', 'x-mock-email': 'alice@example.test' }
const bob = { 'x-mock-user': 'bob', 'x-mock-email': 'bob@example.test' }

async function makeHabit(app: TestApp, headers: Record<string, string>, overrides: Record<string, unknown> = {}): Promise<string> {
  const res = await app.send(
    'POST',
    '/habits',
    {
      name: 'Drink water',
      color: 'blue',
      period: 'day',
      trackingMode: 'many',
      targetCount: 2,
      polarity: 'positive',
      daysOfWeek: 'mon,tue,wed,thu,fri,sat,sun',
      reminderTimesJson: '[]',
      currentStreak: 0,
      recordStreak: 0,
      isArchived: false,
      sortOrder: 0,
      isEncrypted: false,
      ...overrides
    },
    headers
  )
  expect(res.status).toBe(201)
  return res.body.data.id as string
}

describe('habit-analytics lifecycle', () => {
  let app: TestApp

  beforeEach(async () => {
    app = await createTestApp({ dispatchOutbox: false })
  })

  afterEach(async () => {
    await app.close()
  })

  it('requires authentication', async () => {
    expect((await app.send('GET', '/habit-analytics/matrix?startDate=2027-01-10&endDate=2027-01-15')).status).toBe(401)
    expect((await app.send('GET', '/habit-analytics/wellbeing/summary')).status).toBe(401)
  })

  it('tracks multi-count habits, skips, undoes to delete, and recomputes streaks', async () => {
    const habitId = await makeHabit(app, alice)

    const d1 = await app.send('POST', `/habit-analytics/habits/${habitId}/track`, { logDate: '2027-01-13', delta: 2 }, alice)
    expect(d1.status).toBe(200)
    expect(d1.body.data).toMatchObject({ count: 2, status: 'completed', currentStreak: 0, recordStreak: 1 })

    const d2Skip = await app.send('POST', `/habit-analytics/habits/${habitId}/track`, { logDate: '2027-01-14', skip: true }, alice)
    expect(d2Skip.body.data).toMatchObject({ count: 0, status: 'skipped', currentStreak: 1, recordStreak: 1 })

    const d3Part = await app.send('POST', `/habit-analytics/habits/${habitId}/track`, { logDate: '2027-01-15', delta: 1 }, alice)
    expect(d3Part.body.data).toMatchObject({ count: 1, status: 'partial' })

    const d3Done = await app.send('POST', `/habit-analytics/habits/${habitId}/track`, { logDate: '2027-01-15', delta: 1 }, alice)
    expect(d3Done.body.data).toMatchObject({ count: 2, status: 'completed', currentStreak: 2, recordStreak: 2 })

    const undo = await app.send('POST', `/habit-analytics/habits/${habitId}/track`, { logDate: '2027-01-15', delta: -5 }, alice)
    expect(undo.body.data).toMatchObject({ count: 0, status: null, logId: null, recordStreak: 2 })

    expect((await app.send('POST', `/habit-analytics/habits/${habitId}/track`, { logDate: '2027-01-15', delta: 1 }, bob)).status).toBe(404)
  })

  it('returns grouped matrix with ungrouped OTHER bucket and synced wellbeing', async () => {
    const grp = await app.send('POST', '/habit-groups', { name: 'Morning', color: 'amber', isCollapsed: false, sortOrder: 0, isEncrypted: false }, alice)
    await makeHabit(app, alice, { groupId: grp.body.data.id, name: 'Stretch' })
    await makeHabit(app, alice, { name: 'Walk' })
    await app.send(
      'POST',
      '/habit-analytics/wellbeing/upsert',
      { checkinDate: '2027-01-15', moodScore: 4, energyScore: 5, stressScore: 2, emotionsJson: '["calm","grateful"]' },
      alice
    )

    const matrix = await app.send('GET', '/habit-analytics/matrix?startDate=2027-01-14&endDate=2027-01-15&today=2027-01-15', undefined, alice)
    expect(matrix.status).toBe(200)
    expect(matrix.body.data.groups.map((g: { name: string }) => g.name)).toEqual(['Morning', 'OTHER'])
    expect(matrix.body.data.pendingTodayCount).toBe(2)
    expect(matrix.body.data.wellbeing).toHaveLength(1)
  })

  it('upserts daily wellbeing check-ins and computes comparative summaries and none mode', async () => {
    const first = await app.send(
      'POST',
      '/habit-analytics/wellbeing/upsert',
      { checkinDate: '2027-01-14', moodScore: 4, energyScore: 4, stressScore: 2, emotionsJson: '["calm","focused"]' },
      alice
    )
    expect(first.status).toBe(200)
    expect(first.body.data.created).toBe(true)

    const updated = await app.send(
      'POST',
      '/habit-analytics/wellbeing/upsert',
      { checkinDate: '2027-01-14', moodScore: 5, energyScore: 4, stressScore: 1, emotionsJson: '["calm","joyful"]' },
      alice
    )
    expect(updated.status).toBe(200)
    expect(updated.body.data.created).toBe(false)
    expect(updated.body.data.moodScore).toBe(5)

    await app.send(
      'POST',
      '/habit-analytics/wellbeing/upsert',
      { checkinDate: '2027-01-05', moodScore: 2, energyScore: 2, stressScore: 4, emotionsJson: '["calm"]' },
      alice
    )

    const summary = await app.send('GET', '/habit-analytics/wellbeing/summary?timeframe=last_7_days&referenceDate=2027-01-15', undefined, alice)
    expect(summary.status).toBe(200)
    expect(summary.body.data.hidden).toBe(false)
    expect(summary.body.data.mood.currentAverage).toBe(5)
    expect(summary.body.data.mood.previousAverage).toBe(2)
    expect(summary.body.data.mood.deltaPercent).toBe(150)

    const hidden = await app.send('GET', '/habit-analytics/wellbeing/summary?timeframe=none', undefined, alice)
    expect(hidden.body.data.hidden).toBe(true)
    expect(hidden.body.data.currentSeries).toEqual([])
  })
})
