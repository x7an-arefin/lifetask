<script lang="ts">
  import type { Editor } from '@tiptap/core';
  import Bold from '@lucide/svelte/icons/bold';
  import Code from '@lucide/svelte/icons/code';
  import Heading1 from '@lucide/svelte/icons/heading-1';
  import Heading2 from '@lucide/svelte/icons/heading-2';
  import Heading3 from '@lucide/svelte/icons/heading-3';
  import Highlighter from '@lucide/svelte/icons/highlighter';
  import Italic from '@lucide/svelte/icons/italic';
  import Link2 from '@lucide/svelte/icons/link-2';
  import List from '@lucide/svelte/icons/list';
  import ListOrdered from '@lucide/svelte/icons/list-ordered';
  import ListTodo from '@lucide/svelte/icons/list-todo';
  import Minus from '@lucide/svelte/icons/minus';
  import Quote from '@lucide/svelte/icons/quote';
  import Redo2 from '@lucide/svelte/icons/redo-2';
  import SquareCode from '@lucide/svelte/icons/square-code';
  import Strikethrough from '@lucide/svelte/icons/strikethrough';
  import Table from '@lucide/svelte/icons/table';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import Undo2 from '@lucide/svelte/icons/undo-2';
  import Unlink2 from '@lucide/svelte/icons/unlink-2';
  import { Button } from '@shared/ui/button';
  import { Input } from '@shared/ui/input';
  import { Popover, PopoverContent, PopoverTrigger } from '@shared/ui/popover';

  let {
    editor,
    revision = 0,
    includeTable = true
  }: {
    editor: Editor | null;
    revision?: number;
    includeTable?: boolean;
  } = $props();

  let linkOpen = $state(false);
  let linkUrl = $state('');

  const isInTable = $derived(revision >= 0 && Boolean(editor?.isActive('table')));

  /**
  - @author arefin
  - @description Checks whether a Tiptap mark or node is active at the current transaction revision
  */
  function isMarkActive(name: string, attrs?: Record<string, unknown>): boolean {
    if (revision < 0 || !editor) return false;
    return editor.isActive(name, attrs);
  }

  /**
  - @author arefin
  - @description Opens the inline link popover populated with any existing link href at selection
  */
  function handleLinkPopoverOpen(open: boolean): void {
    linkOpen = open;
    if (open && editor) {
      linkUrl = String(editor.getAttributes('link').href ?? '');
    }
  }

  /**
  - @author arefin
  - @description Applies or clears a normalized hyperlink mark on the current Tiptap selection
  */
  function applyLink(event: SubmitEvent): void {
    event.preventDefault();
    if (!editor) return;
    const trimmed = linkUrl.trim();
    if (!trimmed) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      linkOpen = false;
      return;
    }
    const href = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    editor.chain().focus().extendMarkRange('link').setLink({ href }).run();
    linkOpen = false;
  }

  /**
  - @author arefin
  - @description Removes the active hyperlink mark and closes the link popover
  */
  function removeLink(): void {
    if (!editor) return;
    editor.chain().focus().extendMarkRange('link').unsetLink().run();
    linkUrl = '';
    linkOpen = false;
  }
</script>

{#if editor}
  <div
    class="flex flex-wrap items-center gap-0.5 border-b border-border bg-muted/30 px-2 py-1.5"
    role="toolbar"
    aria-label="Formatting toolbar"
  >
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label="Undo"
      title="Undo"
      disabled={revision < 0 || !editor.can().undo()}
      onclick={() => editor?.chain().focus().undo().run()}
    >
      <Undo2 class="size-3.5" />
    </Button>
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label="Redo"
      title="Redo"
      disabled={revision < 0 || !editor.can().redo()}
      onclick={() => editor?.chain().focus().redo().run()}
    >
      <Redo2 class="size-3.5" />
    </Button>

    <span class="mx-1 h-4 w-px bg-border" aria-hidden="true"></span>

    <Button
      type="button"
      variant={isMarkActive('heading', { level: 1 }) ? 'secondary' : 'ghost'}
      size="icon-sm"
      aria-label="Heading 1"
      aria-pressed={isMarkActive('heading', { level: 1 })}
      title="Heading 1"
      onclick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}
    >
      <Heading1 class="size-3.5" />
    </Button>
    <Button
      type="button"
      variant={isMarkActive('heading', { level: 2 }) ? 'secondary' : 'ghost'}
      size="icon-sm"
      aria-label="Heading 2"
      aria-pressed={isMarkActive('heading', { level: 2 })}
      title="Heading 2"
      onclick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
    >
      <Heading2 class="size-3.5" />
    </Button>
    <Button
      type="button"
      variant={isMarkActive('heading', { level: 3 }) ? 'secondary' : 'ghost'}
      size="icon-sm"
      aria-label="Heading 3"
      aria-pressed={isMarkActive('heading', { level: 3 })}
      title="Heading 3"
      onclick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
    >
      <Heading3 class="size-3.5" />
    </Button>

    <span class="mx-1 h-4 w-px bg-border" aria-hidden="true"></span>

    <Button
      type="button"
      variant={isMarkActive('bold') ? 'secondary' : 'ghost'}
      size="icon-sm"
      aria-label="Bold"
      aria-pressed={isMarkActive('bold')}
      title="Bold"
      onclick={() => editor?.chain().focus().toggleBold().run()}
    >
      <Bold class="size-3.5" />
    </Button>
    <Button
      type="button"
      variant={isMarkActive('italic') ? 'secondary' : 'ghost'}
      size="icon-sm"
      aria-label="Italic"
      aria-pressed={isMarkActive('italic')}
      title="Italic"
      onclick={() => editor?.chain().focus().toggleItalic().run()}
    >
      <Italic class="size-3.5" />
    </Button>
    <Button
      type="button"
      variant={isMarkActive('strike') ? 'secondary' : 'ghost'}
      size="icon-sm"
      aria-label="Strikethrough"
      aria-pressed={isMarkActive('strike')}
      title="Strikethrough"
      onclick={() => editor?.chain().focus().toggleStrike().run()}
    >
      <Strikethrough class="size-3.5" />
    </Button>
    <Button
      type="button"
      variant={isMarkActive('code') ? 'secondary' : 'ghost'}
      size="icon-sm"
      aria-label="Inline code"
      aria-pressed={isMarkActive('code')}
      title="Inline code"
      onclick={() => editor?.chain().focus().toggleCode().run()}
    >
      <Code class="size-3.5" />
    </Button>
    <Button
      type="button"
      variant={isMarkActive('highlight') ? 'secondary' : 'ghost'}
      size="icon-sm"
      aria-label="Highlight"
      aria-pressed={isMarkActive('highlight')}
      title="Highlight"
      onclick={() => editor?.chain().focus().toggleHighlight().run()}
    >
      <Highlighter class="size-3.5" />
    </Button>

    <Popover bind:open={linkOpen} onOpenChange={handleLinkPopoverOpen}>
      <PopoverTrigger>
        {#snippet child({ props })}
          <Button
            {...props}
            type="button"
            variant={isMarkActive('link') ? 'secondary' : 'ghost'}
            size="icon-sm"
            aria-label="Link"
            aria-pressed={isMarkActive('link')}
            title="Insert link"
          >
            <Link2 class="size-3.5" />
          </Button>
        {/snippet}
      </PopoverTrigger>
      <PopoverContent class="w-72 p-3" align="start">
        <form class="space-y-2" onsubmit={applyLink}>
          <p class="text-xs font-medium text-foreground">Link URL</p>
          <Input
            type="url"
            size="sm"
            placeholder="https://example.com"
            bind:value={linkUrl}
          />
          <div class="flex items-center justify-between gap-2">
            {#if isMarkActive('link')}
              <Button type="button" variant="ghost" size="sm" onclick={removeLink}>
                <Unlink2 class="size-3.5" />
                Remove
              </Button>
            {:else}
              <span></span>
            {/if}
            <Button type="submit" size="sm">Apply</Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>

    <span class="mx-1 h-4 w-px bg-border" aria-hidden="true"></span>

    <Button
      type="button"
      variant={isMarkActive('bulletList') ? 'secondary' : 'ghost'}
      size="icon-sm"
      aria-label="Bullet list"
      aria-pressed={isMarkActive('bulletList')}
      title="Bullet list"
      onclick={() => editor?.chain().focus().toggleBulletList().run()}
    >
      <List class="size-3.5" />
    </Button>
    <Button
      type="button"
      variant={isMarkActive('orderedList') ? 'secondary' : 'ghost'}
      size="icon-sm"
      aria-label="Ordered list"
      aria-pressed={isMarkActive('orderedList')}
      title="Ordered list"
      onclick={() => editor?.chain().focus().toggleOrderedList().run()}
    >
      <ListOrdered class="size-3.5" />
    </Button>
    <Button
      type="button"
      variant={isMarkActive('taskList') ? 'secondary' : 'ghost'}
      size="icon-sm"
      aria-label="Checklist"
      aria-pressed={isMarkActive('taskList')}
      title="Checklist"
      onclick={() => editor?.chain().focus().toggleTaskList().run()}
    >
      <ListTodo class="size-3.5" />
    </Button>
    <Button
      type="button"
      variant={isMarkActive('blockquote') ? 'secondary' : 'ghost'}
      size="icon-sm"
      aria-label="Blockquote"
      aria-pressed={isMarkActive('blockquote')}
      title="Blockquote"
      onclick={() => editor?.chain().focus().toggleBlockquote().run()}
    >
      <Quote class="size-3.5" />
    </Button>
    <Button
      type="button"
      variant={isMarkActive('codeBlock') ? 'secondary' : 'ghost'}
      size="icon-sm"
      aria-label="Code block"
      aria-pressed={isMarkActive('codeBlock')}
      title="Code block"
      onclick={() => editor?.chain().focus().toggleCodeBlock().run()}
    >
      <SquareCode class="size-3.5" />
    </Button>
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label="Divider"
      title="Horizontal divider"
      onclick={() => editor?.chain().focus().setHorizontalRule().run()}
    >
      <Minus class="size-3.5" />
    </Button>

    {#if includeTable}
      <Button
        type="button"
        variant={isInTable ? 'secondary' : 'ghost'}
        size="icon-sm"
        aria-label="Insert table"
        title="Insert 3x3 table"
        onclick={() =>
          editor?.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
      >
        <Table class="size-3.5" />
      </Button>
      {#if isInTable}
        <div class="ml-1 flex items-center gap-0.5 rounded-lg border border-border bg-card px-1 py-0.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            class="h-6 px-1.5 text-[11px]"
            onclick={() => editor?.chain().focus().addRowAfter().run()}
          >
            +Row
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            class="h-6 px-1.5 text-[11px]"
            onclick={() => editor?.chain().focus().addColumnAfter().run()}
          >
            +Col
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            class="h-6 w-6 text-destructive"
            aria-label="Delete table"
            title="Delete table"
            onclick={() => editor?.chain().focus().deleteTable().run()}
          >
            <Trash2 class="size-3" />
          </Button>
        </div>
      {/if}
    {/if}
  </div>
{/if}
