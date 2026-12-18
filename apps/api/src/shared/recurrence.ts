import { toIsoDate } from './lifetask.js'

// UTC calendar arithmetic: clamp short months without losing the original day.
export function nextOccurrence(rule: string, base: string, anchor: number | null) {
  const match = /^(?:RRULE:)?(?:FREQ=)?(DAILY|WEEKLY|MONTHLY|YEARLY)(?:;INTERVAL=([1-9]\d*))?$/i.exec(rule.trim())
  if (!match || !/^\d{4}-\d{2}-\d{2}$/.test(base)) return null
  const date = new Date(`${base}T00:00:00Z`)
  if (!Number.isFinite(date.getTime()) || toIsoDate(date.getTime()) !== base) return null
  const frequency = match[1]?.toUpperCase()
  const interval = Number(match[2] ?? 1)
  let day = null
  if (frequency === 'DAILY' || frequency === 'WEEKLY') {
    date.setUTCDate(date.getUTCDate() + interval * (frequency === 'WEEKLY' ? 7 : 1))
  } else {
    day = anchor ?? date.getUTCDate()
    date.setUTCMonth(date.getUTCMonth() + interval * (frequency === 'YEARLY' ? 12 : 1) + 1, 0)
    date.setUTCDate(Math.min(day, date.getUTCDate()))
  }
  if (!Number.isFinite(date.getTime()) || date.getUTCFullYear() > 9999) return null
  return { date: toIsoDate(date.getTime()), day }
}
