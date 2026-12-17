import { z } from 'zod';

export const noteFormSchema = z.object({
  notebookId: z.string().nullable().default(null),
  title: z.string().trim().min(1, 'Note title is required').max(1000),
  content: z.string().max(100000).default(''),
  tagsText: z.string().max(500).default(''),
  isPinned: z.boolean().default(false),
  isTemplate: z.boolean().default(false)
});

export type NoteFormValues = z.infer<typeof noteFormSchema>;

export interface NotebookItem {
  id: string;
  name: string;
  color: string;
  isPinLocked: boolean;
}

export interface NoteItem {
  id: string;
  notebookId: string | null;
  title: string;
  content: string;
  tags: string[];
  isPinned: boolean;
  isTemplate: boolean;
  wordCount: number;
  updatedAt: number;
}

export interface RawNoteRecord {
  id: string;
  notebookId?: string | null;
  title?: string;
  content?: string;
  tagsJson?: string | null;
  isPinned?: boolean;
  isTemplate?: boolean;
  wordCount?: number;
  updatedAt?: number;
}
