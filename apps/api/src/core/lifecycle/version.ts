import type { SqlExecutor } from '../ports/database.js'
import type { RequestMeta } from './types.js'

const resources = new Set(['notes', 'notebooks', 'quick-notes', 'journal-entries', 'journal-templates', 'tasks', 'task-subtasks', 'areas', 'habits', 'goals', 'contacts', 'contact-memories', 'time-blocks', 'calendar-connections', 'calendar-events', 'habit-groups', 'habit-logs', 'wellbeing-checkins', 'user-preferences', 'sync-devices', 'user-vaults'])

// Only allow exact CRUD paths. Never interpolate an unchecked identifier.
export async function matchesVersion(db: SqlExecutor, interactive: boolean, request: RequestMeta, owner: string, version: string): Promise<boolean> {
  const [, resource, id, ...rest] = request.path.split('/')
  if (!resource || !resources.has(resource) || !id || rest.length || !['PATCH', 'DELETE'].includes(request.method)) return false
  if (!/^(0|[1-9]\d*)$/.test(version) || !Number.isSafeInteger(Number(version))) return false
  const table = resource.replaceAll('-', '_')
  const select = `SELECT id FROM ${table} WHERE id = ? AND owner_id = ? AND updated_at = ?`
  const args = [id, owner, Number(version)]
  if (!interactive) {
    // D1 queues writes, but reads outside the batch. Assert again inside it.
    await db.query(`INSERT INTO version_guard (stale) SELECT 1 WHERE NOT EXISTS (${select})`, args)
  }
  // The local SQLite provider already holds BEGIN IMMEDIATE.
  const lock = db.dialect === 'sqlite' ? '' : ' FOR UPDATE'
  return (await db.query(select + lock, args)).rowCount === 1
}
