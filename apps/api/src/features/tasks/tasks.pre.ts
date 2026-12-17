import { searchTasksSchema, type SearchTasksInput } from './tasks.schemas.js'
import { preFail, preOk, type PreContext, type PreResult } from '../../core/lifecycle/index.js'
import { issuesOf } from '../../shared/validation.js'
import {
  createTaskSchema,
  listTasksSchema,
  taskIdSchema,
  updateTaskSchema,
  type ListTasksInput,
  type TaskAttributes,
  type TaskIdInput,
  type UpdateTaskInput
} from './tasks.schemas.js'

export async function preListTasks(context: PreContext): Promise<PreResult<ListTasksInput>> {
  const parsed = listTasksSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid list parameters', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preTaskId(context: PreContext): Promise<PreResult<TaskIdInput>> {
  const parsed = taskIdSchema.safeParse(context.raw.params)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid task id', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preCreateTask(context: PreContext): Promise<PreResult<TaskAttributes>> {
  const parsed = createTaskSchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid task', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preUpdateTask(context: PreContext): Promise<PreResult<UpdateTaskInput>> {
  const id = taskIdSchema.safeParse(context.raw.params)
  if (!id.success) return preFail('VALIDATION_FAILED', 'Invalid task id', 400, { issues: issuesOf(id.error) })
  const changes = updateTaskSchema.safeParse(context.raw.body)
  if (!changes.success) return preFail('VALIDATION_FAILED', 'Invalid task changes', 400, { issues: issuesOf(changes.error) })
  return preOk({ id: id.data.id, changes: changes.data })
}

export async function preSearchTasks(context: PreContext): Promise<PreResult<SearchTasksInput>> {
  const parsed = searchTasksSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid search query', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}
