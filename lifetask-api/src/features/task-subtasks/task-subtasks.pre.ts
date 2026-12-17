import { searchTaskSubtasksSchema, type SearchTaskSubtasksInput } from './task-subtasks.schemas.js'
import { preFail, preOk, type PreContext, type PreResult } from '../../core/lifecycle/index.js'
import { issuesOf } from '../../shared/validation.js'
import {
  createTaskSubtaskSchema,
  listTaskSubtasksSchema,
  taskSubtaskIdSchema,
  updateTaskSubtaskSchema,
  type ListTaskSubtasksInput,
  type TaskSubtaskAttributes,
  type TaskSubtaskIdInput,
  type UpdateTaskSubtaskInput
} from './task-subtasks.schemas.js'

export async function preListTaskSubtasks(context: PreContext): Promise<PreResult<ListTaskSubtasksInput>> {
  const parsed = listTaskSubtasksSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid list parameters', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preTaskSubtaskId(context: PreContext): Promise<PreResult<TaskSubtaskIdInput>> {
  const parsed = taskSubtaskIdSchema.safeParse(context.raw.params)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid task subtask id', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preCreateTaskSubtask(context: PreContext): Promise<PreResult<TaskSubtaskAttributes>> {
  const parsed = createTaskSubtaskSchema.safeParse(context.raw.body)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid task subtask', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}

export async function preUpdateTaskSubtask(context: PreContext): Promise<PreResult<UpdateTaskSubtaskInput>> {
  const id = taskSubtaskIdSchema.safeParse(context.raw.params)
  if (!id.success) return preFail('VALIDATION_FAILED', 'Invalid task subtask id', 400, { issues: issuesOf(id.error) })
  const changes = updateTaskSubtaskSchema.safeParse(context.raw.body)
  if (!changes.success) return preFail('VALIDATION_FAILED', 'Invalid task subtask changes', 400, { issues: issuesOf(changes.error) })
  return preOk({ id: id.data.id, changes: changes.data })
}

export async function preSearchTaskSubtasks(context: PreContext): Promise<PreResult<SearchTaskSubtasksInput>> {
  const parsed = searchTaskSubtasksSchema.safeParse(context.raw.query)
  if (!parsed.success) return preFail('VALIDATION_FAILED', 'Invalid search query', 400, { issues: issuesOf(parsed.error) })
  return preOk(parsed.data)
}
