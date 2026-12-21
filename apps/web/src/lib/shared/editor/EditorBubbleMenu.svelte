<script lang="ts">
  import type { Editor } from '@tiptap/core';
  import Bold from '@lucide/svelte/icons/bold';
  import Code from '@lucide/svelte/icons/code';
  import Heading2 from '@lucide/svelte/icons/heading-2';
  import Highlighter from '@lucide/svelte/icons/highlighter';
  import Italic from '@lucide/svelte/icons/italic';
  import Link2 from '@lucide/svelte/icons/link-2';
  import Strikethrough from '@lucide/svelte/icons/strikethrough';
  import Unlink2 from '@lucide/svelte/icons/unlink-2';
  import { Button } from '@shared/ui/button';

  let {
    editor,
    revision = 0,
    element = $bindable<HTMLElement | undefined>(undefined)
  }: {
    editor: Editor | null;
    revision?: number;
    element?: HTMLElement;
  } = $props();

  let editingLink = $state(false);
  let hrefInput = $state('');

  /**
  - @author arefin
  - @description Evaluates whether the specified mark or node type is active in the current editor selection
  */
  function isActive(name: string, attrs?: Record<string, unknown>): boolean {
    if (revision < 0 || !editor) return false;
    return editor.isActive(name, attrs);
  }

  /**
  - @author arefin
  - @description Toggles the inline hyperlink input field inside the floating selection bar
  */
  function toggleLinkEditor(): void {
    if (!editor) return;
    if (isActive('link')) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      editingLink = false;
      return;
    }
    hrefInput = '';
    editingLink = !editingLink;
  }

  /**
  - @author arefin
  - @description Applies the entered URL as a hyperlink mark on the active selection
  */
  function submitLink(event: SubmitEvent): void {
    event.preventDefault();
    if (!editor) return;
    const trimmed = hrefInput.trim();
    if (!trimmed) {
      editingLink = false;
      return;
    }
    const href = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    editor.chain().focus().extendMarkRange('link').setLink({ href }).run();
    editingLink = false;
    hrefInput = '';
  }
</script>

<div
  bind:this={element}
  class="z-[60] flex flex-col gap-1.5 rounded-xl border border-border bg-popover p-1 shadow-lg text-popover-foreground"
  style="visibility: hidden;"
>
  <div class="flex items-center gap-0.5">
    <Button
      type="button"
      variant={isActive('bold') ? 'secondary' : 'ghost'}
      size="icon-sm"
      aria-label="Bold"
      onclick={() => editor?.chain().focus().toggleBold().run()}
    >
      <Bold class="size-3.5" />
    </Button>
    <Button
      type="button"
      variant={isActive('italic') ? 'secondary' : 'ghost'}
      size="icon-sm"
      aria-label="Italic"
      onclick={() => editor?.chain().focus().toggleItalic().run()}
    >
      <Italic class="size-3.5" />
    </Button>
    <Button
      type="button"
      variant={isActive('strike') ? 'secondary' : 'ghost'}
      size="icon-sm"
      aria-label="Strikethrough"
      onclick={() => editor?.chain().focus().toggleStrike().run()}
    >
      <Strikethrough class="size-3.5" />
    </Button>
    <Button
      type="button"
      variant={isActive('code') ? 'secondary' : 'ghost'}
      size="icon-sm"
      aria-label="Code"
      onclick={() => editor?.chain().focus().toggleCode().run()}
    >
      <Code class="size-3.5" />
    </Button>
    <Button
      type="button"
      variant={isActive('highlight') ? 'secondary' : 'ghost'}
      size="icon-sm"
      aria-label="Highlight"
      onclick={() => editor?.chain().focus().toggleHighlight().run()}
    >
      <Highlighter class="size-3.5" />
    </Button>
    <Button
      type="button"
      variant={isActive('heading', { level: 2 }) ? 'secondary' : 'ghost'}
      size="icon-sm"
      aria-label="Heading 2"
      onclick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
    >
      <Heading2 class="size-3.5" />
    </Button>
    <Button
      type="button"
      variant={isActive('link') ? 'secondary' : 'ghost'}
      size="icon-sm"
      aria-label="Toggle link"
      onclick={toggleLinkEditor}
    >
      {#if isActive('link')}
        <Unlink2 class="size-3.5" />
      {:else}
        <Link2 class="size-3.5" />
      {/if}
    </Button>
  </div>

  {#if editingLink}
    <form class="flex items-center gap-1 border-t border-border pt-1" onsubmit={submitLink}>
      <input
        type="url"
        bind:value={hrefInput}
        placeholder="https://..."
        class="h-7 w-44 rounded-lg border border-input bg-background px-2 text-xs text-foreground outline-none focus:ring-1 focus:ring-ring"
      />
      <Button type="submit" size="sm" class="h-7 px-2 text-xs">Set</Button>
    </form>
  {/if}
</div>
