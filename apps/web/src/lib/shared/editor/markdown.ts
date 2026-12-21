import { Extension, generateHTML, generateText, type AnyExtension, type Extensions, type JSONContent } from '@tiptap/core';
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
import Highlight from '@tiptap/extension-highlight';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { TableKit } from '@tiptap/extension-table';
import Typography from '@tiptap/extension-typography';
import { CharacterCount, Placeholder } from '@tiptap/extensions';
import { Markdown, MarkdownManager } from '@tiptap/markdown';
import StarterKit from '@tiptap/starter-kit';
import { common, createLowlight } from 'lowlight';

export type RichEditorVariant = 'full' | 'compact' | 'readonly';

export interface MarkdownExtensionOptions {
  variant?: RichEditorVariant;
  editable?: boolean;
  placeholder?: string;
}

export interface MarkdownHeadingItem {
  level: number;
  text: string;
  index: number;
}

export interface ChecklistStats {
  total: number;
  completed: number;
}

const sharedLowlight = createLowlight(common);
let cachedManager: MarkdownManager | null = null;

/**
- @author arefin
- @description Escapes raw text characters so plain strings render safely inside HTML paragraphs
*/
function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
- @author arefin
- @description Builds the schema extensions shared by Tiptap editors and headless Markdown parsing
*/
export function createSchemaExtensions(options: MarkdownExtensionOptions = {}): Extensions {
  const editable = options.editable ?? true;
  const variant = options.variant ?? 'full';
  const base: AnyExtension[] = [
    StarterKit.configure({
      codeBlock: false,
      link: {
        openOnClick: !editable,
        autolink: true,
        defaultProtocol: 'https',
        markdownLinks: true
      }
    }),
    TaskList,
    TaskItem.configure({ nested: true }),
    Highlight.configure({ multicolor: false }),
    Typography,
    CodeBlockLowlight.configure({ lowlight: sharedLowlight })
  ];
  if (variant !== 'compact') {
    base.push(TableKit.configure({ table: { resizable: false } }));
  }
  return base;
}

/**
- @author arefin
- @description Builds full Tiptap editor extensions including Markdown serialization, placeholders, and word counts
*/
export function createEditorExtensions(
  options: MarkdownExtensionOptions = {},
  extraExtensions: AnyExtension[] = []
): Extensions {
  const placeholder = options.placeholder ?? 'Write or type "/" for commands...';
  const base = createSchemaExtensions(options);
  return [
    ...base,
    Markdown.configure({
      markedOptions: { gfm: true },
      indentation: { style: 'space', size: 2 }
    }),
    Placeholder.configure({ placeholder }),
    CharacterCount,
    ...extraExtensions
  ];
}

/**
- @author arefin
- @description Returns the singleton MarkdownManager instance for headless GFM Markdown parsing
*/
export function getMarkdownManager(): MarkdownManager {
  if (!cachedManager) {
    cachedManager = new MarkdownManager({
      markedOptions: { gfm: true },
      indentation: { style: 'space', size: 2 },
      extensions: createSchemaExtensions({ variant: 'readonly', editable: false })
    });
  }
  return cachedManager;
}

/**
- @author arefin
- @description Parses a GFM Markdown string into a ProseMirror JSON document safely
*/
export function parseMarkdownToJson(markdown: string): JSONContent {
  const trimmed = markdown.trim();
  if (!trimmed) {
    return { type: 'doc', content: [{ type: 'paragraph' }] };
  }
  try {
    return getMarkdownManager().parse(markdown);
  } catch {
    return {
      type: 'doc',
      content: trimmed.split(/\n{2,}/).map((block) => ({
        type: 'paragraph',
        content: [{ type: 'text', text: block }]
      }))
    };
  }
}

/**
- @author arefin
- @description Renders GFM Markdown to semantic HTML using Tiptap schema serialization in browser environments
*/
export function markdownToHtml(markdown: string): string {
  if (!markdown.trim()) return '';
  if (typeof document === 'undefined') {
    return `<p>${escapeHtml(markdown).replaceAll('\n', '<br />')}</p>`;
  }
  const json = parseMarkdownToJson(markdown);
  return generateHTML(json, createSchemaExtensions({ variant: 'readonly', editable: false }));
}

/**
- @author arefin
- @description Extracts clean plain text from GFM Markdown for card previews and search indexing
*/
export function markdownToPlainText(markdown: string): string {
  const trimmed = markdown.trim();
  if (!trimmed) return '';
  try {
    const json = parseMarkdownToJson(trimmed);
    const text = generateText(json, createSchemaExtensions({ variant: 'readonly', editable: false }), {
      blockSeparator: ' '
    });
    return text.replace(/\s+/g, ' ').trim();
  } catch {
    return trimmed
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/`([^`]*)`/g, '$1')
      .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/^[#>*+-]\s+/gm, '')
      .replace(/^[-*]\s+\[[ xX]\]\s+/gm, '')
      .replace(/[*_~==]+/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }
}

/**
- @author arefin
- @description Counts words in a GFM Markdown document using extracted plain text tokens
*/
export function countMarkdownWords(markdown: string): number {
  const plain = markdownToPlainText(markdown);
  if (!plain) return 0;
  return plain.split(/\s+/).filter(Boolean).length;
}

/**
- @author arefin
- @description Extracts unique HTTP and HTTPS links referenced inside GFM Markdown text
*/
export function extractMarkdownLinks(markdown: string): string[] {
  const matches = markdown.match(/https?:\/\/[^\s)>"'`]+/g) ?? [];
  return [...new Set(matches.map((url) => url.replace(/[.,;:!?]+$/, '')))];
}

/**
- @author arefin
- @description Calculates completed and total GFM checklist counts inside a Markdown document
*/
export function extractChecklistStats(markdown: string): ChecklistStats {
  const matches = [...markdown.matchAll(/^\s*[-*+]\s+\[([ xX])\]/gm)];
  let completed = 0;
  for (const match of matches) {
    if (match[1]?.toLowerCase() === 'x') {
      completed += 1;
    }
  }
  return { total: matches.length, completed };
}

/**
- @author arefin
- @description Toggles the nth GFM checklist item inside raw Markdown while preserving formatting
*/
export function toggleMarkdownTaskLine(markdown: string, targetIndex: number, checked: boolean): string {
  let currentIndex = 0;
  return markdown.replace(/^(\s*[-*+]\s+\[)([ xX])(\])/gm, (full, prefix, _state, suffix) => {
    const matchIndex = currentIndex;
    currentIndex += 1;
    if (matchIndex !== targetIndex) return full;
    return `${prefix}${checked ? 'x' : ' '}${suffix}`;
  });
}

/**
- @author arefin
- @description Extracts headings from raw Markdown outside fenced code blocks for document outlines
*/
export function extractMarkdownHeadings(markdown: string): MarkdownHeadingItem[] {
  const headings: MarkdownHeadingItem[] = [];
  const lines = markdown.split(/\r?\n/);
  let inCodeFence = false;
  let index = 0;
  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inCodeFence = !inCodeFence;
      continue;
    }
    if (inCodeFence) continue;
    const match = /^(#{1,3})\s+(.+)$/.exec(line.trim());
    if (match) {
      headings.push({
        level: match[1].length,
        text: match[2].replace(/[*_`~]/g, '').trim(),
        index
      });
      index += 1;
    }
  }
  return headings;
}

export type TiptapExtensionFactory = Extension;
