import { z } from 'zod'
import { isoDatePattern, workflowValues } from '../../shared/lifetask.js'

const boolQuery = z
  .enum(['true', 'false'])
  .optional()
  .transform((value) => value === 'true')

export const prioritizedQuerySchema = z
  .object({
    areaId: z.uuid().optional(),
    goalId: z.uuid().optional(),
    status: z.string().min(1).max(32).optional(),
    includeCompleted: boolQuery,
    limit: z.coerce.number().int().min(1).max(200).default(100)
  })
  .strict()

export const nextOverviewQuerySchema = z
  .object({
    today: z.string().regex(isoDatePattern).optional(),
    limitPerArea: z.coerce.number().int().min(1).max(50).default(10)
  })
  .strict()

export const logbookQuerySchema = z
  .object({
    areaId: z.uuid().optional(),
    limit: z.coerce.number().int().min(1).max(100).default(50),
    offset: z.coerce.number().int().min(0).default(0)
  })
  .strict()

export const uuidParamSchema = z.object({ id: z.uuid() })

export const completeTaskBodySchema = z
  .object({
    completed: z.boolean().default(true)
  })
  .strict()

export const deferTaskBodySchema = z
  .object({
    scheduledDate: z.string().regex(isoDatePattern)
  })
  .strict()

export const surfaceDueBodySchema = z
  .object({
    today: z.string().regex(isoDatePattern).optional()
  })
  .strict()

export const switchWorkflowBodySchema = z
  .object({
    workflow: z.enum(workflowValues),
    defaultSection: z.string().min(1).max(32).optional()
  })
  .strict()

export const deleteGoalBodySchema = z
  .object({
    taskAction: z.enum(['unset', 'delete'])
  })
  .strict()

export const startFocusBodySchema = z
  .object({
    taskId: z.uuid(),
    durationMinutes: z.number().int().min(1).max(240).optional(),
    deviceLabel: z.string().max(120).optional()
  })
  .strict()

export type PrioritizedQuery = z.infer<typeof prioritizedQuerySchema>
export type NextOverviewQuery = z.infer<typeof nextOverviewQuerySchema>
export type LogbookQuery = z.infer<typeof logbookQuerySchema>
export type UuidParam = z.infer<typeof uuidParamSchema>
export type CompleteTaskInput = { id: string; completed: boolean }
export type DeferTaskInput = { id: string; scheduledDate: string }
export type SurfaceDueInput = z.infer<typeof surfaceDueBodySchema>
export type SwitchWorkflowInput = { id: string; workflow: (typeof workflowValues)[number]; defaultSection?: string }
export type DeleteGoalInput = { id: string; taskAction: 'unset' | 'delete' }
export type StartFocusInput = z.infer<typeof startFocusBodySchema>

export interface RankedTask {
  id: string
  areaId: string
  goalId: string | null
  title: string
  status: string
  motivation: string | null
  eisenhowerQuadrant: string | null
  plannedDate: string | null
  priority: number
  agedFromAt: number
  urgencyScore: number
  estimateMinutes: number | null
  progressPercent: number
  recurrenceRule: string | null
  updatedAt: number
  description: string | null
  scheduledDate: string | null
  justCameUp: boolean
  isPinned: boolean
  isCompleted: boolean
  completedAt: number | null
  isEncrypted: boolean
}

export interface PrioritizedOutput {
  items: RankedTask[]
  recommendedNextTaskId: string | null
  activeCount: number
  wipLimit: number
  wipWarning: boolean
  justCameUpCount: number
}

export interface NextOverviewArea {
  areaId: string
  areaName: string
  workflow: string
  color: string
  tasks: RankedTask[]
}

export interface NextOverviewOutput {
  today: string
  justCameUp: RankedTask[]
  areas: NextOverviewArea[]
}

export interface LogbookEntry {
  id: string
  areaId: string
  areaName: string | null
  areaColor: string | null
  goalId: string | null
  title: string
  completedAt: number | null
  estimateMinutes: number | null
  isEncrypted: boolean
}

export interface LogbookOutput {
  totalCompleted: number
  items: LogbookEntry[]
  limit: number
  offset: number
}

export interface GoalProgressOutput {
  goalId: string
  status: string
  totalTasks: number
  completedTasks: number
  remainingTasks: number
  progressPercent: number
}

export interface CompleteTaskOutput {
  taskId: string
  status: string
  isCompleted: boolean
  completedAt: number | null
  progressPercent: number
  completedFocusSessions: number
  completedTimeBlocks: number
}

export interface DeferTaskOutput {
  taskId: string
  status: string
  scheduledDate: string
  justCameUp: boolean
}

export interface DuplicateTaskOutput {
  taskId: string
  sourceTaskId: string
  duplicatedSubtasks: number
}

export interface SurfaceDueOutput {
  today: string
  surfacedCount: number
  taskIds: string[]
}

export interface SwitchWorkflowOutput {
  areaId: string
  workflow: string
  defaultSection: string
  preservedTaskCount: number
}

export interface DeleteGoalOutput {
  goalId: string
  taskAction: 'unset' | 'delete'
  affectedTasks: number
}

export interface FocusSessionOutput {
  id: string
  taskId: string
  areaId: string
  durationMinutes: number
  status: string
  startedAt: number
  endsAt: number
  endedAt: number | null
  bellEnabled: boolean
  taskMovedToStarted: boolean
}
