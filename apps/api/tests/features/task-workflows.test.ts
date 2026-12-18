import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, type TestApp } from '../support/harness.js'

const alice = { 'x-mock-user': 'alice', 'x-mock-email': 'alice@example.test' }
const bob = { 'x-mock-user': 'bob', 'x-mock-email': 'bob@example.test' }

async function makeArea(app: TestApp, headers: Record<string, string>, overrides: Record<string, unknown> = {}): Promise<string> {
  const res = await app.send(
    'POST',
    '/areas',
    {
      name: 'Work',
      description: 'Core work',
      icon: 'briefcase',
      color: 'blue',
      workflow: 'now_later',
      defaultSection: 'now',
      wipLimit: 2,
      showBadgeCount: true,
      isInbox: false,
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

async function makeGoal(app: TestApp, headers: Record<string, string>, areaId: string, title = 'Ship v1'): Promise<string> {
  const res = await app.send(
    'POST',
    '/goals',
    {
      areaId,
      title,
      description: 'Release milestone',
      icon: 'target',
      color: 'green',
      dueDate: '2027-02-01',
      status: 'active',
      sortOrder: 0,
      isEncrypted: false
    },
    headers
  )
  expect(res.status).toBe(201)
  return res.body.data.id as string
}

async function makeTask(app: TestApp, headers: Record<string, string>, areaId: string, overrides: Record<string, unknown> = {}): Promise<string> {
  const res = await app.send(
    'POST',
    '/tasks',
    {
      areaId,
      title: 'Draft spec',
      extractedLinksJson: '[]',
      status: 'now',
      isImportant: false,
      isUrgent: false,
      priority: 0,
      agedFromAt: 1_800_000_000_000,
      progressPercent: 0,
      justCameUp: false,
      isPinned: false,
      isCompleted: false,
      source: 'manual',
      sortOrder: 0,
      isEncrypted: false,
      ...overrides
    },
    headers
  )
  expect(res.status).toBe(201)
  return res.body.data.id as string
}

describe('task-workflows lifecycle', () => {
  let app: TestApp

  beforeEach(async () => {
    app = await createTestApp({ dispatchOutbox: false })
  })

  afterEach(async () => {
    await app.close()
  })

  it('requires authentication on task workflow endpoints', async () => {
    expect((await app.send('GET', '/task-workflows/prioritized')).status).toBe(401)
    expect((await app.send('GET', '/task-workflows/next')).status).toBe(401)
    expect((await app.send('GET', '/task-workflows/logbook')).status).toBe(401)
    expect((await app.send('POST', '/task-workflows/surface-due', {})).status).toBe(401)
  })

  it('ranks prioritized tasks by age and priority, flags WIP limit, and isolates users', async () => {
    const areaId = await makeArea(app, alice, { wipLimit: 1 })
    const olderId = await makeTask(app, alice, areaId, { title: 'Old task', agedFromAt: 1_799_000_000_000, priority: 1 })
    const newerId = await makeTask(app, alice, areaId, { title: 'New task', agedFromAt: 1_800_000_000_000, priority: 1 })
    const bobArea = await makeArea(app, bob)
    await makeTask(app, bob, bobArea, { title: 'Bob secret' })

    const res = await app.send('GET', `/task-workflows/prioritized?areaId=${areaId}`, undefined, alice)
    expect(res.status).toBe(200)
    expect(res.body.data.items.map((t: { id: string }) => t.id)).toEqual([olderId, newerId])
    expect(res.body.data.recommendedNextTaskId).toBe(olderId)
    expect(res.body.data.activeCount).toBe(2)
    expect(res.body.data.wipWarning).toBe(true)

    const bobRes = await app.send('GET', '/task-workflows/prioritized', undefined, bob)
    expect(bobRes.body.data.items).toHaveLength(1)
    expect(bobRes.body.data.items[0].title).toBe('Bob secret')
  })

  it('defers tasks, surfaces due tasks as justCameUp, and exposes next overview', async () => {
    const areaId = await makeArea(app, alice)
    const activeId = await makeTask(app, alice, areaId, { title: 'Write summary' })
    const taskId = await makeTask(app, alice, areaId, { title: 'Renew passport', agedFromAt: 1_790_000_000_000 })

    const defer = await app.send('POST', `/task-workflows/tasks/${taskId}/defer`, { scheduledDate: '2027-01-16' }, alice)
    expect(defer.status).toBe(200)
    expect(defer.body.data).toMatchObject({ taskId, status: 'later', scheduledDate: '2027-01-16', justCameUp: false })

    const notYet = await app.send('POST', '/task-workflows/surface-due', { today: '2027-01-15' }, alice)
    expect(notYet.body.data.surfacedCount).toBe(0)

    const surfaced = await app.send('POST', '/task-workflows/surface-due', { today: '2027-01-16' }, alice)
    expect(surfaced.status).toBe(200)
    expect(surfaced.body.data.surfacedCount).toBe(1)
    expect(surfaced.body.data.taskIds).toEqual([taskId])

    const next = await app.send('GET', '/task-workflows/next?today=2027-01-16', undefined, alice)
    expect(next.status).toBe(200)
    expect(next.body.data.justCameUp.map((t: { id: string }) => t.id)).toEqual([taskId])
    expect(next.body.data.areas[0].areaId).toBe(areaId)
    expect(next.body.data.areas[0].tasks.map((t: { id: string }) => t.id)).toContain(activeId)
  })

  it.each([
    ['FREQ=DAILY', '2028-02-28', '2028-02-29'],
    ['weekly', '2027-12-28', '2028-01-04'],
    ['RRULE:FREQ=MONTHLY', '2028-01-31', '2028-02-29'],
    ['FREQ=YEARLY', '2028-02-29', '2029-02-28']
  ])('schedules exactly one successor for %s across retries and reopening', async (recurrenceRule, scheduledDate, expected) => {
    const areaId = await makeArea(app, alice)
    const id = await makeTask(app, alice, areaId, { recurrenceRule, scheduledDate })
    for (const completed of [true, true, false, true]) {
      const result = await app.send('POST', `/task-workflows/tasks/${id}/complete`, { completed }, alice)
      expect(result.status).toBe(200)
      const list = await app.send('GET', '/tasks', undefined, alice)
      expect(list.body.data.items).toHaveLength(2)
      expect(list.body.data.items).toContainEqual(expect.objectContaining({
        areaId, recurrenceRule, scheduledDate: expected, sourceId: id, isCompleted: false, progressPercent: 0
      }))
    }
  })

  it('duplicates a task with subtasks, completes/reopens with focus and logbook sync', async () => {
    const areaId = await makeArea(app, alice)
    const taskId = await makeTask(app, alice, areaId, { title: 'Prepare deck', estimateMinutes: 45 })
    const sub = await app.send(
      'POST',
      '/task-subtasks',
      { taskId, title: 'Create slides', isCompleted: true, sortOrder: 0, isEncrypted: false },
      alice
    )
    expect(sub.status).toBe(201)

    const dup = await app.send('POST', `/task-workflows/tasks/${taskId}/duplicate`, undefined, alice)
    expect(dup.status).toBe(201)
    expect(dup.body.data.duplicatedSubtasks).toBe(1)
    expect(dup.body.data.taskId).not.toBe(taskId)

    const focus = await app.send('POST', '/task-workflows/focus/start', { taskId, durationMinutes: 25 }, alice)
    expect(focus.status).toBe(201)
    expect(focus.body.data.status).toBe('running')
    const sessionId = focus.body.data.id as string

    const complete = await app.send('POST', `/task-workflows/tasks/${taskId}/complete`, { completed: true }, alice)
    expect(complete.status).toBe(200)
    expect(complete.body.data).toMatchObject({ isCompleted: true, progressPercent: 100, completedFocusSessions: 1 })

    const focusRow = await app.send('GET', `/focus-sessions/${sessionId}`, undefined, alice)
    expect(focusRow.body.data.status).toBe('completed')

    const logbook = await app.send('GET', '/task-workflows/logbook', undefined, alice)
    expect(logbook.body.data.totalCompleted).toBe(1)
    expect(logbook.body.data.items[0].id).toBe(taskId)

    expect((await app.send('POST', `/task-workflows/tasks/${taskId}/complete`, { completed: false }, bob)).status).toBe(404)
  })

  it('supports starting, cancelling, and completing focus sessions directly', async () => {
    const areaId = await makeArea(app, alice)
    const taskId = await makeTask(app, alice, areaId)

    const started = await app.send('POST', '/task-workflows/focus/start', { taskId, durationMinutes: 15 }, alice)
    const id1 = started.body.data.id as string
    const cancelled = await app.send('POST', `/task-workflows/focus/${id1}/cancel`, undefined, alice)
    expect(cancelled.status).toBe(200)
    expect(cancelled.body.data.status).toBe('cancelled')

    const started2 = await app.send('POST', '/task-workflows/focus/start', { taskId, durationMinutes: 10 }, alice)
    const id2 = started2.body.data.id as string
    const done = await app.send('POST', `/task-workflows/focus/${id2}/complete`, undefined, alice)
    expect(done.status).toBe(200)
    expect(done.body.data.status).toBe('completed')

    expect((await app.send('POST', `/task-workflows/focus/${id2}/cancel`, undefined, bob)).status).toBe(404)
  })

  it('switches workflows non-destructively and tracks/deletes goals with unset or delete', async () => {
    const areaId = await makeArea(app, alice, { workflow: 'now_later' })
    const g1 = await makeGoal(app, alice, areaId, 'Goal 1')
    const t1 = await makeTask(app, alice, areaId, { goalId: g1, isCompleted: true, status: 'completed' })
    const t2 = await makeTask(app, alice, areaId, { goalId: g1 })

    const sw = await app.send('POST', `/task-workflows/areas/${areaId}/switch-workflow`, { workflow: 'kanban', defaultSection: 'next' }, alice)
    expect(sw.status).toBe(200)
    expect(sw.body.data).toMatchObject({ workflow: 'kanban', defaultSection: 'next', preservedTaskCount: 2 })

    const progress = await app.send('GET', `/task-workflows/goals/${g1}/progress`, undefined, alice)
    expect(progress.status).toBe(200)
    expect(progress.body.data).toMatchObject({ totalTasks: 2, completedTasks: 1, remainingTasks: 1, progressPercent: 50 })

    const delUnset = await app.send('POST', `/task-workflows/goals/${g1}/delete`, { taskAction: 'unset' }, alice)
    expect(delUnset.status).toBe(200)
    expect(delUnset.body.data.affectedTasks).toBe(2)
    expect((await app.send('GET', `/tasks/${t1}`, undefined, alice)).body.data.goalId).toBeNull()
    expect((await app.send('GET', `/tasks/${t2}`, undefined, alice)).status).toBe(200)

    const g2 = await makeGoal(app, alice, areaId, 'Goal 2')
    const t3 = await makeTask(app, alice, areaId, { goalId: g2 })
    const delAll = await app.send('POST', `/task-workflows/goals/${g2}/delete`, { taskAction: 'delete' }, alice)
    expect(delAll.status).toBe(200)
    expect((await app.send('GET', `/tasks/${t3}`, undefined, alice)).status).toBe(404)
  })
})
