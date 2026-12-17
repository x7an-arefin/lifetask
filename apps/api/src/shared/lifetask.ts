export const DAY_MS = 86_400_000

export const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/

export const workflowValues = [
  'now_later',
  'kanban',
  'priority_list',
  'plan_your_days',
  'must_should_want',
  'eisenhower_matrix'
] as const

export type WorkflowType = (typeof workflowValues)[number]

export const defaultSectionForWorkflow: Record<WorkflowType, string> = {
  now_later: 'later',
  kanban: 'later',
  priority_list: 'later',
  plan_your_days: 'later',
  must_should_want: 'later',
  eisenhower_matrix: 'later'
}

export const activeSectionsForWorkflow: Record<WorkflowType, readonly string[]> = {
  now_later: ['now'],
  kanban: ['started'],
  priority_list: [],
  plan_your_days: ['now', 'started'],
  must_should_want: ['now', 'started'],
  eisenhower_matrix: ['now', 'started']
}

export const moodTimeframes = [
  'last_7_days',
  'last_30_days',
  'last_90_days',
  'last_365_days',
  'this_week',
  'last_week',
  'this_month',
  'last_month',
  'this_year',
  'last_year',
  'all_time',
  'none'
] as const

export type MoodTimeframe = (typeof moodTimeframes)[number]

const weekdayKeys = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const

export function toIsoDate(epochMs: number): string {
  return new Date(epochMs).toISOString().slice(0, 10)
}

export function parseIsoDate(value: string): Date | null {
  if (!isoDatePattern.test(value)) return null
  const [y, m, d] = value.split('-').map(Number)
  if (y === undefined || m === undefined || d === undefined) return null
  const date = new Date(Date.UTC(y, m - 1, d))
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null
  return date
}

export function addDays(isoDate: string, deltaDays: number): string {
  const date = parseIsoDate(isoDate)
  if (date === null) return isoDate
  date.setUTCDate(date.getUTCDate() + deltaDays)
  return date.toISOString().slice(0, 10)
}

export function dayOfWeekKey(isoDate: string): string {
  const date = parseIsoDate(isoDate)
  if (date === null) return 'mon'
  return weekdayKeys[date.getUTCDay()] ?? 'mon'
}

export function isoWeekKey(isoDate: string): string {
  const date = parseIsoDate(isoDate)
  if (date === null) return '1970-W01'
  const copy = new Date(date.getTime())
  const day = copy.getUTCDay() || 7
  copy.setUTCDate(copy.getUTCDate() + 4 - day)
  const yearStart = new Date(Date.UTC(copy.getUTCFullYear(), 0, 1))
  const week = Math.ceil(((copy.getTime() - yearStart.getTime()) / DAY_MS + 1) / 7)
  return `${copy.getUTCFullYear()}-W${String(week).padStart(2, '0')}`
}

export function previousIsoWeekKey(weekKey: string): string {
  const match = /^(\d{4})-W(\d{2})$/.exec(weekKey)
  if (!match) return weekKey
  const year = Number(match[1])
  const week = Number(match[2])
  const jan4 = new Date(Date.UTC(year, 0, 4))
  const jan4Day = jan4.getUTCDay() || 7
  const monday = new Date(jan4.getTime() + ((week - 1) * 7 - (jan4Day - 1)) * DAY_MS)
  monday.setUTCDate(monday.getUTCDate() - 7)
  return isoWeekKey(monday.toISOString().slice(0, 10))
}

export function parseClockMinutes(hhmm: string | null): number | null {
  if (hhmm === null) return null
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim())
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null
  return hours * 60 + minutes
}

export function currentUtcMinutes(epochMs: number): number {
  const date = new Date(epochMs)
  return date.getUTCHours() * 60 + date.getUTCMinutes()
}

export function computeTaskUrgencyScore(priority: number, agedFromAt: number, isPinned: boolean, nowMs: number): number {
  const ageDays = Math.max(0, (nowMs - agedFromAt) / DAY_MS)
  const pinnedBonus = isPinned ? 1000 : 0
  return Math.round((pinnedBonus + priority * 10 + ageDays * 2) * 100) / 100
}

export function countWords(text: string): number {
  const trimmed = text.trim()
  if (trimmed === '') return 0
  return trimmed.split(/\s+/).length
}

export function escapeLikePattern(query: string): string {
  return `%${query.toLowerCase().replace(/[!%_]/g, (char) => `!${char}`)}%`
}

export function parseStringArrayJson(raw: string | null): string[] {
  if (raw === null || raw.trim() === '') return []
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((entry): entry is string => typeof entry === 'string' && entry.trim().length > 0)
  } catch {
    return []
  }
}

export function parseReconnectIntervalDays(cadence: string | null, explicitDays: number | null): number | null {
  if (explicitDays !== null && explicitDays >= 1) return explicitDays
  if (cadence === null) return null
  const normalized = cadence.trim().toLowerCase()
  if (normalized === '') return null
  if (normalized === 'daily' || normalized === 'every day') return 1
  if (normalized === 'weekly' || normalized === 'every week') return 7
  if (normalized === 'biweekly' || normalized === 'fortnightly' || normalized === 'every other week') return 14
  if (normalized === 'monthly' || normalized === 'every month') return 30
  if (normalized === 'quarterly' || normalized === 'every quarter') return 90
  if (normalized === 'yearly' || normalized === 'annually' || normalized === 'every year') return 365
  const countMatch = /^every\s+(\d+)\s+(day|days|week|weeks|month|months|year|years)$/.exec(normalized)
  if (countMatch) {
    const count = Number(countMatch[1])
    const unit = countMatch[2] ?? 'days'
    if (count < 1) return null
    if (unit.startsWith('day')) return count
    if (unit.startsWith('week')) return count * 7
    if (unit.startsWith('month')) return count * 30
    return count * 365
  }
  if (normalized.startsWith('every ') && (normalized.includes('monday') || normalized.includes('tuesday') || normalized.includes('wednesday') || normalized.includes('thursday') || normalized.includes('friday') || normalized.includes('saturday') || normalized.includes('sunday'))) {
    const dayHits = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].filter((day) => normalized.includes(day)).length
    return Math.max(1, Math.round(7 / Math.max(1, dayHits)))
  }
  return null
}

export interface DateRangePair {
  currentStart: string | null
  currentEnd: string
  previousStart: string | null
  previousEnd: string | null
}

function monthBounds(year: number, monthIndex: number): { start: string; end: string } {
  const start = new Date(Date.UTC(year, monthIndex, 1)).toISOString().slice(0, 10)
  const end = new Date(Date.UTC(year, monthIndex + 1, 0)).toISOString().slice(0, 10)
  return { start, end }
}

export function computeTimeframeRange(timeframe: MoodTimeframe, referenceDate: string): DateRangePair {
  const ref = parseIsoDate(referenceDate) ?? new Date()
  const refIso = ref.toISOString().slice(0, 10)
  const rolling = (days: number): DateRangePair => {
    const currentStart = addDays(refIso, -(days - 1))
    const previousEnd = addDays(currentStart, -1)
    const previousStart = addDays(previousEnd, -(days - 1))
    return { currentStart, currentEnd: refIso, previousStart, previousEnd }
  }
  switch (timeframe) {
    case 'last_7_days':
      return rolling(7)
    case 'last_30_days':
      return rolling(30)
    case 'last_90_days':
      return rolling(90)
    case 'last_365_days':
      return rolling(365)
    case 'this_week': {
      const dow = ref.getUTCDay() || 7
      const currentStart = addDays(refIso, -(dow - 1))
      const previousEnd = addDays(currentStart, -1)
      return { currentStart, currentEnd: refIso, previousStart: addDays(previousEnd, -6), previousEnd }
    }
    case 'last_week': {
      const dow = ref.getUTCDay() || 7
      const thisMonday = addDays(refIso, -(dow - 1))
      const currentEnd = addDays(thisMonday, -1)
      const currentStart = addDays(currentEnd, -6)
      const previousEnd = addDays(currentStart, -1)
      return { currentStart, currentEnd, previousStart: addDays(previousEnd, -6), previousEnd }
    }
    case 'this_month': {
      const currentStart = `${refIso.slice(0, 7)}-01`
      const prev = monthBounds(ref.getUTCFullYear(), ref.getUTCMonth() - 1)
      return { currentStart, currentEnd: refIso, previousStart: prev.start, previousEnd: prev.end }
    }
    case 'last_month': {
      const cur = monthBounds(ref.getUTCFullYear(), ref.getUTCMonth() - 1)
      const prev = monthBounds(ref.getUTCFullYear(), ref.getUTCMonth() - 2)
      return { currentStart: cur.start, currentEnd: cur.end, previousStart: prev.start, previousEnd: prev.end }
    }
    case 'this_year': {
      const y = ref.getUTCFullYear()
      return { currentStart: `${y}-01-01`, currentEnd: refIso, previousStart: `${y - 1}-01-01`, previousEnd: `${y - 1}-12-31` }
    }
    case 'last_year': {
      const y = ref.getUTCFullYear() - 1
      return { currentStart: `${y}-01-01`, currentEnd: `${y}-12-31`, previousStart: `${y - 1}-01-01`, previousEnd: `${y - 1}-12-31` }
    }
    case 'all_time':
    case 'none':
      return { currentStart: null, currentEnd: refIso, previousStart: null, previousEnd: null }
  }
}

const alphabet = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'

export function randomUrlToken(length = 32): string {
  const limit = 256 - (256 % alphabet.length)
  let output = ''
  while (output.length < length) {
    const bytes = new Uint8Array(Math.max(16, length - output.length))
    crypto.getRandomValues(bytes)
    for (const byte of bytes) {
      if (byte >= limit) continue
      output += alphabet[byte % alphabet.length] ?? 'a'
      if (output.length === length) break
    }
  }
  return output
}

export function extractBearerToken(headers: Headers): string | null {
  const value = headers.get('authorization')
  if (value === null) return null
  if (!value.toLowerCase().startsWith('bearer ')) return null
  const token = value.slice(7).trim()
  return token === '' ? null : token
}
