import { z } from 'zod';

export const goalFormSchema = z.object({
  areaId: z.string().min(1, 'Area is required'),
  title: z.string().trim().min(1, 'Goal title is required').max(500),
  description: z.string().max(10000).optional(),
  dueDate: z.string().max(32).optional(),
  color: z.string().min(1).default('blue'),
  status: z.enum(['active', 'completed', 'archived']).default('active')
});

export type GoalFormValues = z.infer<typeof goalFormSchema>;

export interface GoalItem {
  id: string;
  areaId: string;
  title: string;
  description: string;
  color: string;
  dueDate: string | null;
  status: 'active' | 'completed' | 'archived';
  progressPercent: number;
  totalTasks: number;
  completedTasks: number;
  sortOrder: number;
}

export interface RawGoalRecord {
  id: string;
  areaId?: string;
  title?: string;
  description?: string | null;
  color?: string | null;
  dueDate?: string | null;
  status?: string;
  sortOrder?: number;
}
