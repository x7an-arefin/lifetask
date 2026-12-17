import { preFail, preOk, type PreContext, type PreResult } from '../../core/lifecycle/index.js'
import { issuesOf } from '../../shared/validation.js'
import {
  journalStatsQuerySchema,
  memoriesQuerySchema,
  todayEntryBodySchema,
  type JournalStatsQuery,
  type MemoriesQuery,
  type TodayEntryInput
} from './journal-insights.schemas.js'

export async function preJournalStats(context: PreContext): Promise<PreResult<JournalStatsQuery>> {
  const parsed = journalStatsQuerySchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid journal stats query', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preTodayEntry(context: PreContext): Promise<PreResult<TodayEntryInput>> {
  const parsed = todayEntryBodySchema.safeParse(context.raw.body ?? {})
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid today entry payload', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preMemories(context: PreContext): Promise<PreResult<MemoriesQuery>> {
  const parsed = memoriesQuerySchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid memories query', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}
