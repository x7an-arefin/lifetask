import { z } from 'zod';

export type WorkflowType =
  | 'now_later'
  | 'kanban'
  | 'priority_list'
  | 'plan_your_days'
  | 'must_should_want'
  | 'eisenhower_matrix';

export const WORKFLOW_OPTIONS: Array<{ value: WorkflowType; label: string; description: string }> = [
  { value: 'now_later', label: 'Now / Later', description: 'Low-stress daily execution with collapsible backlog' },
  { value: 'kanban', label: 'Kanban', description: 'Later, Next, Started, Waiting, and Completed stages' },
  { value: 'priority_list', label: 'Priority List', description: 'Single flat list sorted by Age + Priority' },
  { value: 'plan_your_days', label: 'Plan Your Days', description: 'Date-organized Today, Tomorrow, and Upcoming buckets' },
  { value: 'must_should_want', label: 'Must / Should / Want', description: 'Obligation tiers to eliminate decision fatigue' },
  { value: 'eisenhower_matrix', label: 'Eisenhower Matrix', description: 'Urgent vs Important strategic 4-quadrant triage' }
];

export const areaFormSchema = z.object({
  name: z.string().trim().min(1, 'Area name is required').max(500),
  description: z.string().max(10000).optional(),
  color: z.string().min(1).default('blue'),
  workflow: z.enum([
    'now_later',
    'kanban',
    'priority_list',
    'plan_your_days',
    'must_should_want',
    'eisenhower_matrix'
  ]).default('now_later'),
  wipLimit: z.number().int().min(0).max(500).nullable().default(null),
  showBadgeCount: z.boolean().default(true)
});

export type AreaFormValues = z.infer<typeof areaFormSchema>;

export interface AreaItem {
  id: string;
  name: string;
  description: string;
  color: string;
  workflow: WorkflowType;
  defaultSection: string;
  wipLimit: number | null;
  showBadgeCount: boolean;
  isInbox: boolean;
  isArchived: boolean;
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
}

export interface RawAreaRecord {
  id: string;
  name?: string;
  description?: string | null;
  color?: string;
  workflow?: string;
  defaultSection?: string;
  wipLimit?: number | null;
  showBadgeCount?: boolean;
  isInbox?: boolean;
  isArchived?: boolean;
  sortOrder?: number;
  createdAt?: number;
  updatedAt?: number;
}
