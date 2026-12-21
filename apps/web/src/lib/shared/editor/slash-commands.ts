import { Extension, type Editor, type Range } from '@tiptap/core';
import Suggestion, { exitSuggestion, type SuggestionProps } from '@tiptap/suggestion';

export interface SlashCommandItem {
  id: string;
  label: string;
  description: string;
  keywords: string[];
  badge: string;
  execute: (editor: Editor, range: Range) => void;
}

/**
- @author arefin
- @description Builds the catalog of Markdown block commands available from the editor slash menu
*/
export function getSlashCommandItems(includeTable: boolean): SlashCommandItem[] {
  const items: SlashCommandItem[] = [
    {
      id: 'h1',
      label: 'Heading 1',
      description: 'Large section title',
      keywords: ['h1', 'title', 'heading'],
      badge: 'H1',
      execute: (editor, range) => {
        editor.chain().focus().deleteRange(range).setNode('heading', { level: 1 }).run();
      }
    },
    {
      id: 'h2',
      label: 'Heading 2',
      description: 'Medium subsection heading',
      keywords: ['h2', 'subtitle', 'heading'],
      badge: 'H2',
      execute: (editor, range) => {
        editor.chain().focus().deleteRange(range).setNode('heading', { level: 2 }).run();
      }
    },
    {
      id: 'h3',
      label: 'Heading 3',
      description: 'Compact topic heading',
      keywords: ['h3', 'heading'],
      badge: 'H3',
      execute: (editor, range) => {
        editor.chain().focus().deleteRange(range).setNode('heading', { level: 3 }).run();
      }
    },
    {
      id: 'task',
      label: 'Checklist',
      description: 'Interactive to-do checkbox list',
      keywords: ['todo', 'task', 'checkbox', 'check'],
      badge: '[]',
      execute: (editor, range) => {
        editor.chain().focus().deleteRange(range).toggleTaskList().run();
      }
    },
    {
      id: 'bullet',
      label: 'Bullet List',
      description: 'Unordered dot list',
      keywords: ['ul', 'list', 'bullet'],
      badge: '-',
      execute: (editor, range) => {
        editor.chain().focus().deleteRange(range).toggleBulletList().run();
      }
    },
    {
      id: 'ordered',
      label: 'Numbered List',
      description: 'Sequential numbered steps',
      keywords: ['ol', 'number', 'ordered'],
      badge: '1.',
      execute: (editor, range) => {
        editor.chain().focus().deleteRange(range).toggleOrderedList().run();
      }
    },
    {
      id: 'quote',
      label: 'Blockquote',
      description: 'Callout or reflective quote',
      keywords: ['quote', 'callout', 'blockquote'],
      badge: '"',
      execute: (editor, range) => {
        editor.chain().focus().deleteRange(range).toggleBlockquote().run();
      }
    },
    {
      id: 'code',
      label: 'Code Block',
      description: 'Fenced code block with highlighting',
      keywords: ['code', 'snippet', 'pre'],
      badge: '</>',
      execute: (editor, range) => {
        editor.chain().focus().deleteRange(range).toggleCodeBlock().run();
      }
    },
    {
      id: 'divider',
      label: 'Divider',
      description: 'Horizontal section separator',
      keywords: ['hr', 'divider', 'line', 'rule'],
      badge: '---',
      execute: (editor, range) => {
        editor.chain().focus().deleteRange(range).setHorizontalRule().run();
      }
    }
  ];

  if (includeTable) {
    items.push({
      id: 'table',
      label: 'Table',
      description: 'Insert a 3x3 GFM Markdown table',
      keywords: ['table', 'grid', 'matrix'],
      badge: '3x3',
      execute: (editor, range) => {
        editor
          .chain()
          .focus()
          .deleteRange(range)
          .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
          .run();
      }
    });
  }

  return items;
}

/**
- @author arefin
- @description Renders the floating DOM list for active Tiptap slash command suggestions
*/
function renderSlashMenuList(
  container: HTMLElement,
  props: SuggestionProps<SlashCommandItem, SlashCommandItem>,
  selectedIndex: number
): void {
  container.replaceChildren();
  if (props.items.length === 0) {
    const emptyEl = document.createElement('div');
    emptyEl.className = 'px-2.5 py-2 text-xs text-muted-foreground';
    emptyEl.textContent = 'No matching blocks';
    container.appendChild(emptyEl);
    return;
  }

  props.items.forEach((item, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = [
      'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors',
      index === selectedIndex
        ? 'bg-accent text-accent-foreground'
        : 'text-foreground hover:bg-muted'
    ].join(' ');
    button.addEventListener('mousedown', (event) => {
      event.preventDefault();
      props.command(item);
    });

    const badgeEl = document.createElement('span');
    badgeEl.className =
      'inline-flex h-6 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-muted/70 font-mono text-[10px] font-semibold text-muted-foreground';
    badgeEl.textContent = item.badge;

    const textWrap = document.createElement('span');
    textWrap.className = 'min-w-0 flex-1';

    const titleEl = document.createElement('span');
    titleEl.className = 'block truncate font-medium';
    titleEl.textContent = item.label;

    const descEl = document.createElement('span');
    descEl.className = 'block truncate text-[11px] text-muted-foreground';
    descEl.textContent = item.description;

    textWrap.appendChild(titleEl);
    textWrap.appendChild(descEl);
    button.appendChild(badgeEl);
    button.appendChild(textWrap);
    container.appendChild(button);
  });
}

/**
- @author arefin
- @description Creates the Tiptap `/` slash command extension with keyboard navigation and floating placement
*/
export function createSlashCommandsExtension(includeTable = true): Extension {
  return Extension.create({
    name: 'slashCommands',
    addProseMirrorPlugins() {
      return [
        Suggestion<SlashCommandItem, SlashCommandItem>({
          editor: this.editor,
          char: '/',
          startOfLine: false,
          items: ({ query }) => {
            const normalized = query.trim().toLowerCase();
            const catalog = getSlashCommandItems(includeTable);
            if (!normalized) return catalog;
            return catalog.filter(
              (item) =>
                item.label.toLowerCase().includes(normalized) ||
                item.description.toLowerCase().includes(normalized) ||
                item.keywords.some((kw) => kw.includes(normalized))
            );
          },
          command: ({ editor, range, props }) => {
            props.execute(editor, range);
          },
          render: () => {
            let menuEl: HTMLDivElement | null = null;
            let unmount: (() => void) | null = null;
            let currentProps: SuggestionProps<SlashCommandItem, SlashCommandItem> | null = null;
            let selectedIndex = 0;

            return {
              onStart: (props) => {
                currentProps = props;
                selectedIndex = 0;
                menuEl = document.createElement('div');
                menuEl.className =
                  'z-[70] max-h-72 w-64 overflow-y-auto rounded-xl border border-border bg-popover p-1.5 shadow-xl text-popover-foreground';
                renderSlashMenuList(menuEl, props, selectedIndex);
                unmount = props.mount(menuEl);
              },
              onUpdate: (props) => {
                currentProps = props;
                if (selectedIndex >= props.items.length) {
                  selectedIndex = 0;
                }
                if (menuEl) {
                  renderSlashMenuList(menuEl, props, selectedIndex);
                }
              },
              onKeyDown: ({ event }) => {
                if (!currentProps) return false;
                if (event.key === 'Escape') {
                  exitSuggestion(currentProps.editor.view);
                  return true;
                }
                if (currentProps.items.length === 0) return false;
                if (event.key === 'ArrowDown') {
                  selectedIndex = (selectedIndex + 1) % currentProps.items.length;
                  if (menuEl) renderSlashMenuList(menuEl, currentProps, selectedIndex);
                  return true;
                }
                if (event.key === 'ArrowUp') {
                  selectedIndex =
                    (selectedIndex - 1 + currentProps.items.length) % currentProps.items.length;
                  if (menuEl) renderSlashMenuList(menuEl, currentProps, selectedIndex);
                  return true;
                }
                if (event.key === 'Enter') {
                  const chosen = currentProps.items[selectedIndex];
                  if (chosen) {
                    currentProps.command(chosen);
                    return true;
                  }
                }
                return false;
              },
              onExit: () => {
                unmount?.();
                unmount = null;
                menuEl = null;
                currentProps = null;
              }
            };
          }
        })
      ];
    }
  });
}
