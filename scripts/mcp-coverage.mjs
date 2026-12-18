import assert from 'node:assert/strict'
import { getToolsForMode } from '@lifetask/mcp-core'
export async function runCoverage({ api, rpc, read, write, admin, compact, eventId, date, taskId: restTask }) {
  const tools = getToolsForMode(),
    results = new Map()
  assert.equal(tools.length, 82)
  for (const mode of ['full', 'compact']) {
    const list = await rpc('tools/list', {}, admin, mode)
    assert.deepEqual(
      list.tools.map((t) => t.name).sort(),
      getToolsForMode(mode)
        .map((t) => t.name)
        .sort(),
    )
    console.log(mode, list.tools.length)
  }
  assert(read && write && admin)
  assert.equal(getToolsForMode('compact').length, 39)
  await assert.rejects(
    rpc('tools/call', { name: 'get_task', arguments: { id: restTask } }, read, 'compact'),
    /not found|unknown tool|not registered/i,
  )
  const modeFor = (tool) => (compact && tool.includeInCompact ? 'compact' : 'full')
  // Freeze the destructive permission boundary independently of registry metadata.
  const adminTools = [
    'delete_area',
    'delete_goal_safely',
    'delete_habit',
    'delete_task',
    'delete_task_subtask',
    'delete_time_block',
  ]
  assert.deepEqual(
    tools
      .filter((t) => t.scope === 'lifetask:admin')
      .map((t) => t.name)
      .sort(),
    adminTools,
  )
  assert.equal(tools.filter((t) => t.scope === 'lifetask:read').length, 35)
  const contains = (value) => (data) => {
    assert(value && JSON.stringify(data).includes(value), 'Missing expected record')
  }
  const field = (key, value) => (data) => assert.equal(data[key], value)
  const gone = (path) => () => api(path, undefined, 'GET', 404)
  async function call(name, args = {}, check, beforeAllowed) {
    const tool = tools.find((t) => t.name === name)
    assert(tool, name)
    const scope = tool.scope.split(':')[1]
    const invoke = (bearer, mode) => rpc('tools/call', { name, arguments: args }, bearer, mode)
    try {
      if (scope !== 'read') await assert.rejects(invoke(read, modeFor(tool)), /403: .*insufficient_scope/)
      if (scope === 'admin') await assert.rejects(invoke(write, modeFor(tool)), /403: .*insufficient_scope/)
      await beforeAllowed?.()
      const response = await invoke({ read, write, admin }[scope], modeFor(tool))
      const data = JSON.parse(response.content[0].text)
      assert(data != null)
      await check?.(data)
      if (!results.has(name)) results.set(name, true)
      return data
    } catch (e) {
      results.set(name, false)
      console.error('FAIL', name, e.message.slice(0, 380))
      return {}
    }
  }
  const title = 'Orchid',
    content = 'Orchid sample text',
    q = 'Orchid'
  await call('check_api_health')
  await call('initialize_workspace_defaults')
  await call('get_workspace_context')
  const { id: areaId } = await call('create_area', { name: title })
  await call('list_areas', { q }, contains(areaId))
  await call('update_area', { id: areaId, name: 'Orchid work' }, field('name', 'Orchid work'))
  await call('switch_area_workflow', { id: areaId, workflow: 'kanban' })
  const { id: goalId } = await call('create_goal', { title, areaId })
  await call('list_goals', { areaId }, contains(goalId))
  await call('update_goal', { id: goalId, title: 'Orchid goal' }, field('title', 'Orchid goal'))
  const { id: taskId } = await call('create_task', { title, areaId, goalId }, async (d) =>
    assert.equal((await api('/tasks/' + d.id)).title, title),
  )
  await call('get_task', { id: restTask }, field('id', restTask))
  const task = { id: taskId }
  await call('update_task', { ...task, title: 'Orchid task' }, async () =>
    assert.equal((await api('/tasks/' + taskId)).title, 'Orchid task'),
  )
  await call('search_tasks', { q }, contains(taskId))
  await call('get_goal_progress', { id: goalId })
  await call('get_prioritized_tasks', { areaId })
  await call('get_next_tasks_overview')
  const { id: sub } = await call('upsert_task_subtask', { taskId, title })
  await call('list_task_subtasks', { taskId }, contains(sub))
  await call('duplicate_task', task)
  await call('defer_task', { ...task, scheduledDate: date })
  await call('surface_due_tasks', { today: date })
  const timer = await call('manage_focus_timer', { action: 'start', taskId, durationMinutes: 25 })
  await call('manage_focus_timer', { action: 'complete', sessionId: timer.id })
  const { id: block } = await call('upsert_time_block', { title, blockDate: date, startMinute: 540 })
  await call('search_time_blocks', { blockDate: date }, contains(block))
  await call('get_daily_plan', { date }, contains(block))
  await call('complete_task', task, field('isCompleted', true))
  await call('get_logbook', {}, contains(taskId))
  await call('search_calendar_events', { eventDate: date }, contains(eventId))
  await call('create_meeting_note', { eventId })
  await call('save_quick_note', { content })
  await call('get_quick_note', {}, contains(content))
  await call('promote_quick_note', { target: 'note', title })
  const { id: groupId } = await call('upsert_habit_group', { name: title })
  await call('list_habit_groups', {}, contains(groupId))
  const { id: habitId } = await call('create_habit', { name: title, groupId })
  await call('list_habits', { q }, contains(habitId))
  await call('update_habit', { id: habitId, name: 'Orchid habit' }, field('name', 'Orchid habit'))
  await call('track_habit', { habitId, logDate: date })
  await call('get_habit_matrix', { startDate: date, endDate: date, today: date }, contains(habitId))
  await call('upsert_wellbeing_checkin', { checkinDate: date, moodScore: 4 })
  await call('get_wellbeing_analytics', { referenceDate: date })
  await call('list_emotion_presets')
  const { id: notebookId } = await call('upsert_notebook', { name: title })
  await call('list_notebooks', {}, contains(notebookId))
  const { id: noteId } = await call('create_note', { title, content, notebookId, isTemplate: true })
  await call('search_notes', { q }, contains(noteId))
  await call('get_note', { id: noteId }, field('content', content))
  await call('update_note', { id: noteId, title: 'Orchid note' }, field('title', 'Orchid note'))
  await call('create_note_from_template', { templateId: noteId, title })
  const share = await call('manage_public_note_share', { action: 'publish', noteId })
  await call('manage_public_note_share', { action: 'revoke', shareId: share.id }, field('isActive', false))
  await call('open_today_journal', { entryDate: '2027-02-11' })
  const { id: journal } = await call('create_journal_entry', {
    entryDate: '2027-02-12',
    title,
    content,
    isHappyMemory: true,
    happyMemoryExcerpt: title,
  })
  await call('search_journal_entries', { q }, contains(journal))
  await call('update_journal_entry', { id: journal, title: 'Orchid entry' }, field('title', 'Orchid entry'))
  await call('get_journal_stats', { referenceDate: '2027-02-12' })
  await call('list_happy_memories', {}, contains(journal))
  const { id: contactId } = await call('create_contact', { firstName: title })
  await call('get_contact', { id: contactId }, field('firstName', title))
  await call('update_contact', { id: contactId, lastName: 'Smith' }, field('lastName', 'Smith'))
  await call('search_contacts', { q }, contains(contactId))
  await call('get_overdue_relationships')
  await call('get_upcoming_birthdays')
  await call('record_contact_reconnect', { contactId, memoryContent: content })
  const memory = await call('create_contact_memory', { contactId, content })
  await call('list_contact_memories', { contactId }, contains(memory.id))
  const file = await call('upload_file', {
    filename: 'tiny.png',
    contentType: 'image/png',
    contentBase64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
  })
  await call('get_file_asset', { id: file.id }, contains(file.id))
  await call('update_user_preferences', { timezone: 'Asia/Dhaka' })
  await call('get_user_preferences', {}, contains('Asia/Dhaka'))
  await call('search_workspace', { q }, contains(taskId))
  await call('export_workspace_backup', {}, contains(noteId))
  for (const [name, path, id] of [
    ['delete_file', 'files', file.id],
    ['delete_contact', 'contacts', contactId],
    ['delete_journal_entry', 'journal-entries', journal],
    ['delete_note', 'notes', noteId],
    ['delete_habit', 'habits', habitId],
    ['delete_time_block', 'time-blocks', block],
    ['delete_task_subtask', 'task-subtasks', sub],
    ['delete_task', 'tasks', taskId],
    ['delete_goal_safely', 'goals', goalId],
    ['delete_area', 'areas', areaId],
  ]) {
    const resource = '/' + path + '/' + id
    await call(name, { id }, gone(resource), () => api(resource))
  }
  for (const t of tools) console.log('TOOL', t.name, t.scope, modeFor(t), results.get(t.name) ? 'PASS' : 'FAIL')
  assert.equal([...results.values()].filter(Boolean).length, tools.length)
}
