import { z } from 'zod';
import type { WorkflowType } from '@features/areas';
import type {
  CalendarEventItem,
  NextHabitCard,
  TimeBlockItem
} from '@features/calendar/data_access/calendar.model';

export const taskFormSchema = z.object({
  areaId: z.string().min(1, 'Area is required'),
  goalId: z.string().nullable().default(null),
  title: z.string().trim().min(1, 'Task title is required').max(1000),
  description: z.string().max(50000).optional(),
  status: z.string().min(1).default('now'),
  motivation: z.enum(['must', 'should', 'want']).nullable().default(null),
  eisenhowerQuadrant: z.enum(['do_now', 'delegate', 'do_later', 'avoid']).nullable().default(null),
  plannedDate: z.string().nullable().default(null),
  priority: z.number().int().min(-100).max(100).default(0),
  estimateMinutes: z.number().int().min(1).max(10080).nullable().default(null),
  progressPercent: z.number().int().min(0).max(100).default(0),
  recurrenceRule: z.string().max(200).nullable().default(null),
  scheduledDate: z.string().nullable().default(null)
});

export type TaskFormValues = z.infer<typeof taskFormSchema>;

export interface TaskSubtaskItem {
  id: string;
  taskId: string;
  title: string;
  isCompleted: boolean;
  sortOrder: number;
}

export interface TaskItem {
  id: string;
  areaId: string;
  goalId: string | null;
  title: string;
  description: string;
  extractedLinks: string[];
  status: string;
  motivation: string | null;
  eisenhowerQuadrant: string | null;
  plannedDate: string | null;
  priority: number;
  urgencyScore: number;
  estimateMinutes: number | null;
  progressPercent: number;
  recurrenceRule: string | null;
  scheduledDate: string | null;
  justCameUp: boolean;
  isPinned: boolean;
  isCompleted: boolean;
  completedAt: number | null;
}

export interface RawTaskRecord {
  id: string;
  areaId?: string;
  goalId?: string | null;
  title?: string;
  description?: string | null;
  extractedLinksJson?: string | null;
  status?: string;
  motivation?: string | null;
  eisenhowerQuadrant?: string | null;
  plannedDate?: string | null;
  priority?: number;
  urgencyScore?: number;
  estimateMinutes?: number | null;
  progressPercent?: number;
  recurrenceRule?: string | null;
  scheduledDate?: string | null;
  justCameUp?: boolean;
  isPinned?: boolean;
  isCompleted?: boolean;
  completedAt?: number | null;
}

export interface TaskSectionBucket {
  key: string;
  label: string;
  tasks: TaskItem[];
}

export interface DayTimelineData {
  date: string;
  events: CalendarEventItem[];
  timeBlocks: TimeBlockItem[];
  nextHabit: NextHabitCard | null;
  pendingHabitsCount: number;
}

export interface NextOverviewArea {
  areaId: string;
  areaName: string;
  workflow: WorkflowType;
  color: string;
  tasks: RawTaskRecord[];
}

export interface WorkflowSectionDef {
  key: string;
  label: string;
}

export const WORKFLOW_SECTIONS: Record<WorkflowType, WorkflowSectionDef[]> = {
  now_later: [
    { key: 'now', label: 'Now' },
    { key: 'later', label: 'Later' }
  ],
  kanban: [
    { key: 'next', label: 'Next' },
    { key: 'started', label: 'Started' },
    { key: 'waiting', label: 'Waiting' },
    { key: 'later', label: 'Later' }
  ],
  priority_list: [{ key: 'active', label: 'Priority List' }],
  plan_your_days: [
    { key: 'today', label: 'Today' },
    { key: 'tomorrow', label: 'Tomorrow' },
    { key: 'upcoming', label: 'Upcoming' },
    { key: 'later', label: 'Later' }
  ],
  must_should_want: [
    { key: 'must', label: 'Must' },
    { key: 'should', label: 'Should' },
    { key: 'want', label: 'Want' },
    { key: 'later', label: 'Later' }
  ],
  eisenhower_matrix: [
    { key: 'do_now', label: 'Do Now (Important + Urgent)' },
    { key: 'delegate', label: 'Delegate (Urgent)' },
    { key: 'do_later', label: 'Do Later (Important)' },
    { key: 'avoid', label: 'Avoid / Eliminate' }
  ]
};
