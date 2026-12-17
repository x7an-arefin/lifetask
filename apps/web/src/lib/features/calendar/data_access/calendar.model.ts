import { z } from 'zod';

export const timeBlockFormSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(500),
  blockDate: z.string().min(1),
  startHour: z.number().int().min(0).max(23),
  startMinuteOffset: z.number().int().min(0).max(59).default(0),
  durationMinutes: z.number().int().min(5).max(720).default(60),
  colorId: z.string().default('blue')
});

export type TimeBlockFormValues = z.infer<typeof timeBlockFormSchema>;

export interface CalendarEventItem {
  id: string;
  title: string;
  startMinute: number;
  endMinute: number;
  meetingUrl: string | null;
}

export interface TimeBlockItem {
  id: string;
  title: string;
  blockDate: string;
  startMinute: number;
  durationMinutes: number;
  itemType: string;
  colorId: string;
}

export interface NextHabitCard {
  id: string;
  name: string;
  color: string;
  scheduledTime: string | null;
}
