import { preFail, preOk, type PreContext, type PreResult } from '../../core/lifecycle/index.js'
import { issuesOf } from '../../shared/validation.js'
import {
  birthdaysQuerySchema,
  contactIdParamSchema,
  overdueQuerySchema,
  reconnectBodySchema,
  type BirthdaysQuery,
  type OverdueQuery,
  type ReconnectInput
} from './crm-actions.schemas.js'

export async function preOverdue(context: PreContext): Promise<PreResult<OverdueQuery>> {
  const parsed = overdueQuerySchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid overdue query', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preReconnect(context: PreContext): Promise<PreResult<ReconnectInput>> {
  const id = contactIdParamSchema.safeParse(context.raw.params)
  if (!id.success) return preFail('VALIDATION_FAILED', 'Contact identifier must be a valid UUID', 400)
  const parsed = reconnectBodySchema.safeParse(context.raw.body ?? {})
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid reconnect payload', 400, { issues: issuesOf(parsed.error) })
  return preOk({ id: id.data.id, ...parsed.data })
}

export async function preBirthdays(context: PreContext): Promise<PreResult<BirthdaysQuery>> {
  const parsed = birthdaysQuerySchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid birthdays query', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}
