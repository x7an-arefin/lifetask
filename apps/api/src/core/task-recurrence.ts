import type { SqlExecutor } from './ports/database.js'
import { newId } from '../shared/ids.js'
import { toIsoDate } from '../shared/lifetask.js'
import { nextOccurrence } from '../shared/recurrence.js'
import { readFlag, readNullableNumber, readNullableText, readNumber, readText } from '../shared/rows.js'

type Row = Record<string, unknown>

// Called in the completion transaction. Reopening leaves successors (and edits) intact.
// The unique parent index also protects simultaneous completions on different workers.
export async function scheduleSuccessor(db: SqlExecutor, ownerId: string, id: string, now: number,
  task: { recurrenceRule: string | null; scheduledDate: string | null; plannedDate: string | null }, resetAnchor = false) {
  if (!task.recurrenceRule) return
  const existing = await db.query('SELECT id FROM tasks WHERE recurrence_parent_id = ?', [id])
  if (existing.rows.length) return
  const parent = await db.query<Row>('SELECT recurrence_day FROM tasks WHERE id = ? AND owner_id = ?', [id, ownerId])
  const base = task.scheduledDate ?? task.plannedDate ?? toIsoDate(now)
  const next = nextOccurrence(task.recurrenceRule, base, resetAnchor ? null : readNullableNumber(parent.rows[0]?.recurrence_day))
  if (!next) return
  const child = newId()
  // INSERT ... SELECT sees the preceding update even on batched D1 transactions.
  const conflict = db.dialect === 'mysql' ? 'ON DUPLICATE KEY UPDATE id = tasks.id' : 'ON CONFLICT (recurrence_parent_id) DO NOTHING'
  await db.query(`INSERT INTO tasks (
    id, owner_id, area_id, goal_id, title, description, extracted_links_json, status, motivation,
    eisenhower_quadrant, is_important, is_urgent, planned_date, priority, aged_from_at, estimate_minutes,
    progress_percent, scheduled_date, just_came_up, is_pinned, is_completed, recurrence_rule, source,
    source_id, sort_order, is_encrypted, encryption_nonce, created_at, updated_at, recurrence_parent_id, recurrence_day
  ) SELECT ?, owner_id, area_id, goal_id, title, description, extracted_links_json, 'later', motivation,
    eisenhower_quadrant, is_important, is_urgent, ?, priority, ?, estimate_minutes,
    0, ?, ?, is_pinned, ?, recurrence_rule, 'recurrence', id, sort_order, is_encrypted, encryption_nonce, ?, ?, id, ?
    FROM tasks WHERE id = ? AND owner_id = ? ${conflict}`,
  [child, task.plannedDate ? next.date : null, now, next.date, false, false, now, now, next.day, id, ownerId])
  await copySubtasks(db, ownerId, id, child, now)
}

export async function copySubtasks(db: SqlExecutor, ownerId: string, id: string, clonedId: string, now: number) {
  const subtasksRes = await db.query<Row>(
    'SELECT id, parent_subtask_id, title, sort_order, is_encrypted, encryption_nonce FROM task_subtasks WHERE task_id = ? AND owner_id = ? ORDER BY sort_order ASC, created_at ASC',
    [id, ownerId]
  )
  const idMap = new Map<string, string>()
  for (const sub of subtasksRes.rows) idMap.set(readText(sub.id), newId())
  for (const sub of subtasksRes.rows) {
    const oldParent = readNullableText(sub.parent_subtask_id)
    const newParent = oldParent === null ? null : (idMap.get(oldParent) ?? null)
    await db.query(
      'INSERT INTO task_subtasks (id, owner_id, task_id, parent_subtask_id, title, is_completed, completed_at, sort_order, is_encrypted, encryption_nonce, created_at, updated_at) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? FROM tasks WHERE id = ? AND owner_id = ?',
      [
        idMap.get(readText(sub.id)) as string,
        ownerId,
        clonedId,
        newParent,
        readText(sub.title),
        false,
        null,
        readNumber(sub.sort_order),
        readFlag(sub.is_encrypted),
        readNullableText(sub.encryption_nonce),
        now,
        now,
        clonedId,
        ownerId
      ]
    )
  }
  return subtasksRes.rows.length
}
