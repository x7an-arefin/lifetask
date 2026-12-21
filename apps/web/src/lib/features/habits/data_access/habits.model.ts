import { z } from 'zod';

export const habitFormSchema = z.object({
  groupId: z.string().nullable().default(null),
  name: z.string().trim().min(1, 'Habit name is required').max(500),
  description: z.string().max(10000).optional(),
  color: z.string().min(1).default('red'),
  period: z.enum(['daily', 'weekly']).default('daily'),
  trackingMode: z.enum(['once', 'many_times']).default('once'),
  targetCount: z.number().int().min(1).max(1000).default(1),
  polarity: z.enum(['positive', 'negative']).default('positive'),
  daysOfWeek: z.string().default('mon,tue,wed,thu,fri,sat,sun'),
  scheduledTime: z.string().max(32).optional(),
  timeNeededMinutes: z.number().int().min(1).max(480).nullable().default(null)
});

export type HabitFormValues = z.infer<typeof habitFormSchema>;

export interface HabitItem {
  id: string;
  groupId: string | null;
  name: string;
  description: string;
  color: string;
  period: 'daily' | 'weekly';
  trackingMode: 'once' | 'many_times';
  targetCount: number;
  polarity: 'positive' | 'negative';
  daysOfWeek: string;
  scheduledTime: string | null;
  timeNeededMinutes: number | null;
  currentStreak: number;
  recordStreak: number;
  logsByDate: Record<string, { count: number; status: string }>;
}

export interface HabitGroupItem {
  id: string | null;
  name: string;
  habits: HabitItem[];
}

export interface WellbeingCheckinItem {
  id: string;
  checkinDate: string;
  moodScore: number | null;
  energyScore: number | null;
  stressScore: number | null;
  emotionsJson: string | null;
  note?: string | null;
}

export interface WellbeingSeriesPoint {
  date: string;
  mood: number | null;
  energy: number | null;
  stress: number | null;
}

export interface WellbeingSummary {
  moodAverage: number;
  moodDeltaPercent: number;
  energyAverage: number;
  energyDeltaPercent: number;
  stressAverage: number;
  stressDeltaPercent: number;
  currentSeries: WellbeingSeriesPoint[];
  previousSeries: WellbeingSeriesPoint[];
  topEmotions: Array<{ emotion: string; count: number }>;
}

export const WELLBEING_TIMEFRAMES = [
  { value: 'last_7_days', label: 'Last 7 days' },
  { value: 'last_30_days', label: 'Last 30 days' },
  { value: 'last_90_days', label: 'Last 90 days' },
  { value: 'last_365_days', label: 'Last 365 days' },
  { value: 'this_week', label: 'This week' },
  { value: 'this_month', label: 'This month' },
  { value: 'all_time', label: 'All Time' },
  { value: 'none', label: 'Hide charts' }
];
