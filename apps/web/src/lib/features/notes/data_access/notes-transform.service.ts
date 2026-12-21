import { countMarkdownWords, markdownToPlainText } from '@shared/editor/markdown';
import type { NoteFormValues, NoteItem, RawNoteRecord } from './notes.model';

export const notesTransformService = {
  /**
  - @author arefin
  - @description Parses raw API note rows and tag JSON into clean UI note models
  */
  fromApi(raw: RawNoteRecord): NoteItem {
    let tags: string[] = [];
    if (raw.tagsJson) {
      try {
        const parsed = JSON.parse(raw.tagsJson);
        if (Array.isArray(parsed)) tags = parsed.map(String);
      } catch {
        tags = [];
      }
    }
    const content = raw.content ?? '';
    return {
      id: raw.id,
      notebookId: raw.notebookId ?? null,
      title: raw.title ?? 'Untitled Note',
      content,
      tags,
      isPinned: raw.isPinned ?? false,
      isTemplate: raw.isTemplate ?? false,
      wordCount: raw.wordCount && raw.wordCount > 0 ? raw.wordCount : countMarkdownWords(content),
      updatedAt: raw.updatedAt ?? Date.now()
    };
  },

  /**
  - @author arefin
  - @description Builds a clean single-line excerpt string from a note's GFM Markdown body
  */
  excerpt(content: string, maxLength = 120): string {
    const plain = markdownToPlainText(content);
    if (plain.length <= maxLength) return plain;
    return `${plain.slice(0, maxLength - 1).trimEnd()}...`;
  },

  /**
  - @author arefin
  - @description Converts note form values into a create payload
  */
  toCreatePayload(values: NoteFormValues): Record<string, unknown> {
    const tags = values.tagsText
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean);
    const wordCount = countMarkdownWords(values.content);
    return {
      notebookId: values.notebookId || null,
      title: values.title.trim(),
      content: values.content,
      tagsJson: JSON.stringify(tags),
      isPinned: values.isPinned,
      isTemplate: values.isTemplate,
      isArchived: false,
      calendarEventId: null,
      source: null,
      sourceId: null,
      wordCount,
      isEncrypted: false,
      encryptionNonce: null
    };
  },

  /**
  - @author arefin
  - @description Converts note form values into a partial update payload
  */
  toUpdatePayload(values: NoteFormValues): Record<string, unknown> {
    const tags = values.tagsText
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean);
    const wordCount = countMarkdownWords(values.content);
    return {
      notebookId: values.notebookId || null,
      title: values.title.trim(),
      content: values.content,
      tagsJson: JSON.stringify(tags),
      isPinned: values.isPinned,
      isTemplate: values.isTemplate,
      wordCount
    };
  }
};
