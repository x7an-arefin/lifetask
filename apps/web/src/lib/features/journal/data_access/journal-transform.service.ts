import { countMarkdownWords, markdownToPlainText } from '@shared/editor/markdown';
import type { JournalEntryItem, JournalFormValues } from './journal.model';

export const journalTransformService = {
  /**
  - @author arefin
  - @description Groups journal entries by YYYY-MM month key in descending order
  */
  groupByMonth(entries: JournalEntryItem[]): Array<{ yearMonth: string; entries: JournalEntryItem[] }> {
    const groups = new Map<string, JournalEntryItem[]>();
    const sorted = [...entries].sort((a, b) => b.entryDate.localeCompare(a.entryDate));
    for (const entry of sorted) {
      const ym = entry.yearMonth || entry.entryDate.slice(0, 7);
      const bucket = groups.get(ym) ?? [];
      bucket.push(entry);
      groups.set(ym, bucket);
    }
    return [...groups.entries()].map(([yearMonth, list]) => ({ yearMonth, entries: list }));
  },

  /**
  - @author arefin
  - @description Converts validated journal form values into a create payload
  */
  toCreatePayload(values: JournalFormValues): Record<string, unknown> {
    const wordCount = countMarkdownWords(values.content);
    const fallbackExcerpt = markdownToPlainText(values.content).slice(0, 140);
    return {
      entryDate: values.entryDate,
      yearMonth: values.entryDate.slice(0, 7),
      year: values.entryDate.slice(0, 4),
      title: values.title?.trim() || null,
      content: values.content,
      isHappyMemory: values.isHappyMemory,
      happyMemoryExcerpt: values.isHappyMemory
        ? values.happyMemoryExcerpt?.trim() || fallbackExcerpt
        : null,
      templateId: null,
      source: null,
      sourceId: null,
      wordCount,
      isEncrypted: false,
      encryptionNonce: null
    };
  },

  /**
  - @author arefin
  - @description Converts validated journal form values into a partial update payload
  */
  toUpdatePayload(values: JournalFormValues): Record<string, unknown> {
    const wordCount = countMarkdownWords(values.content);
    const fallbackExcerpt = markdownToPlainText(values.content).slice(0, 140);
    return {
      entryDate: values.entryDate,
      yearMonth: values.entryDate.slice(0, 7),
      year: values.entryDate.slice(0, 4),
      title: values.title?.trim() || null,
      content: values.content,
      isHappyMemory: values.isHappyMemory,
      happyMemoryExcerpt: values.isHappyMemory
        ? values.happyMemoryExcerpt?.trim() || fallbackExcerpt
        : null,
      wordCount
    };
  }
};
