import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, type TestApp } from '../support/harness.js'

const alice = { 'x-mock-user': 'alice', 'x-mock-email': 'alice@example.test' }
const bob = { 'x-mock-user': 'bob', 'x-mock-email': 'bob@example.test' }

describe('daily-planner lifecycle', () => {
  let app: TestApp

  beforeEach(async () => {
    app = await createTestApp({ dispatchOutbox: false })
  })

  afterEach(async () => {
    await app.close()
  })

  it('requires authentication', async () => {
    expect((await app.send('GET', '/daily-planner/day')).status).toBe(401)
    expect((await app.send('POST', '/daily-planner/quick-note/promote', { target: 'note' })).status).toBe(401)
  })

  it('builds the unified day plan and ranks overdue scheduled habits first', async () => {
    const conn = await app.send(
      'POST',
      '/calendar-connections',
      {
        provider: 'google',
        displayName: 'Primary',
        encryptedCredentials: 'enc',
        color: 'blue',
        syncMode: 'poll',
        readOnly: true,
        isEnabled: true,
        isEncrypted: true
      },
      alice
    )
    const connectionId = conn.body.data.id as string

    await app.send(
      'POST',
      '/calendar-events',
      {
        connectionId,
        externalUid: 'evt-1',
        title: 'Standup',
        eventDate: '2027-01-15',
        startAt: 1_800_003_600_000,
        endAt: 1_800_005_400_000,
        isAllDay: false,
        isEncrypted: false
      },
      alice
    )

    await app.send(
      'POST',
      '/time-blocks',
      {
        itemType: 'task',
        title: 'Deep work',
        blockDate: '2027-01-15',
        startMinute: 600,
        durationMinutes: 60,
        color: 'purple',
        status: 'scheduled',
        isEncrypted: false
      },
      alice
    )

    const morningHabit = await app.send(
      'POST',
      '/habits',
      {
        name: 'Meditate',
        color: 'teal',
        period: 'day',
        trackingMode: 'once',
        targetCount: 1,
        polarity: 'positive',
        daysOfWeek: 'mon,tue,wed,thu,fri,sat,sun',
        scheduledTime: '07:00',
        reminderTimesJson: '[]',
        currentStreak: 0,
        recordStreak: 0,
        isArchived: false,
        sortOrder: 0,
        isEncrypted: false
      },
      alice
    )
    await app.send(
      'POST',
      '/habits',
      {
        name: 'Read',
        color: 'amber',
        period: 'day',
        trackingMode: 'once',
        targetCount: 1,
        polarity: 'positive',
        daysOfWeek: 'mon,tue,wed,thu,fri,sat,sun',
        scheduledTime: '21:00',
        reminderTimesJson: '[]',
        currentStreak: 0,
        recordStreak: 0,
        isArchived: false,
        sortOrder: 1,
        isEncrypted: false
      },
      alice
    )

    const day = await app.send('GET', '/daily-planner/day?date=2027-01-15&nowMinutes=540', undefined, alice)
    expect(day.status).toBe(200)
    expect(day.body.data.events).toHaveLength(1)
    expect(day.body.data.timeBlocks).toHaveLength(1)
    expect(day.body.data.pendingHabitsCount).toBe(2)
    expect(day.body.data.nextHabit.id).toBe(morningHabit.body.data.id)
    expect(day.body.data.nextHabit.isOverdueWindow).toBe(true)
  })

  it('promotes the persistent quick note to a note or journal entry and clears on request', async () => {
    const empty = await app.send('POST', '/daily-planner/quick-note/promote', { target: 'note' }, alice)
    expect(empty.status).toBe(404)

    const qn = await app.send('POST', '/quick-notes', { content: 'Great insight about focus', revision: 1, isEncrypted: false }, alice)
    expect(qn.status).toBe(201)

    const toNote = await app.send('POST', '/daily-planner/quick-note/promote', { target: 'note', title: 'Focus insight' }, alice)
    expect(toNote.status).toBe(201)
    expect(toNote.body.data.cleared).toBe(false)
    const note = await app.send('GET', `/notes/${toNote.body.data.createdId}`, undefined, alice)
    expect(note.body.data.title).toBe('Focus insight')

    const toJournal = await app.send(
      'POST',
      '/daily-planner/quick-note/promote',
      { target: 'journal', entryDate: '2027-01-15', clearAfter: true },
      alice
    )
    expect(toJournal.status).toBe(201)
    expect(toJournal.body.data.cleared).toBe(true)
    const entry = await app.send('GET', `/journal-entries/${toJournal.body.data.createdId}`, undefined, alice)
    expect(entry.body.data.content).toContain('Great insight')
    const afterQn = await app.send('GET', `/quick-notes/${qn.body.data.id}`, undefined, alice)
    expect(afterQn.body.data.content).toBe('')
  })

  it('spawns a meeting note linked to a calendar event and blocks other users', async () => {
    const conn = await app.send(
      'POST',
      '/calendar-connections',
      {
        provider: 'ical',
        displayName: 'ICS',
        encryptedCredentials: 'enc',
        color: 'green',
        syncMode: 'poll',
        readOnly: true,
        isEnabled: true,
        isEncrypted: true
      },
      alice
    )
    const ev = await app.send(
      'POST',
      '/calendar-events',
      {
        connectionId: conn.body.data.id,
        externalUid: 'evt-2',
        title: '1:1 Sync',
        eventDate: '2027-01-15',
        startAt: 1_800_003_600_000,
        endAt: 1_800_007_200_000,
        isAllDay: false,
        isEncrypted: false
      },
      alice
    )
    const tpl = await app.send(
      'POST',
      '/notes',
      { title: 'Meeting Template', content: '## Agenda\n- ', tagsJson: '[]', isPinned: false, isTemplate: true, isArchived: false, source: 'manual', wordCount: 1, isEncrypted: false },
      alice
    )

    expect((await app.send('POST', `/daily-planner/events/${ev.body.data.id}/meeting-note`, {}, bob)).status).toBe(404)

    const spawned = await app.send('POST', `/daily-planner/events/${ev.body.data.id}/meeting-note`, { templateId: tpl.body.data.id }, alice)
    expect(spawned.status).toBe(201)
    const note = await app.send('GET', `/notes/${spawned.body.data.noteId}`, undefined, alice)
    expect(note.body.data.content).toBe('## Agenda\n- ')
    const updatedEv = await app.send('GET', `/calendar-events/${ev.body.data.id}`, undefined, alice)
    expect(updatedEv.body.data.meetingNoteId).toBe(spawned.body.data.noteId)
  })
})
