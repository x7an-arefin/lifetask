import { z } from 'zod';

export const journalFormSchema = z.object({
  entryDate: z.string().min(1),
  title: z.string().max(500).optional(),
  content: z.string().trim().min(1, 'Write something before saving').max(100000),
  isHappyMemory: z.boolean().default(false),
  happyMemoryExcerpt: z.string().max(1000).optional()
});

export type JournalFormValues = z.infer<typeof journalFormSchema>;

export interface JournalEntryItem {
  id: string;
  entryDate: string;
  yearMonth: string;
  year: string;
  title: string;
  content: string;
  isHappyMemory: boolean;
  happyMemoryExcerpt: string;
  wordCount: number;
}

export interface JournalStats {
  totalEntries: number;
  totalMemories: number;
  currentStreak: number;
  monthsJournaling: number;
}

export interface JournalTemplateItem {
  id: string;
  name: string;
  promptText: string;
  isDefault: boolean;
}
