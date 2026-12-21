<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { Editor, type AnyExtension } from '@tiptap/core';
  import BubbleMenu from '@tiptap/extension-bubble-menu';
  import Bold from '@lucide/svelte/icons/bold';
  import Italic from '@lucide/svelte/icons/italic';
  import List from '@lucide/svelte/icons/list';
  import ListTodo from '@lucide/svelte/icons/list-todo';
  import { Button } from '@shared/ui/button';
  import { cn } from '@shared/utils';
  import EditorBubbleMenu from './EditorBubbleMenu.svelte';
  import EditorToolbar from './EditorToolbar.svelte';
  import { createEditorExtensions, type RichEditorVariant } from './markdown';
  import { createSlashCommandsExtension } from './slash-commands';

  let {
    id,
    value = $bindable(''),
    variant = 'full',
    placeholder = 'Write or type "/" for commands...',
    editable = true,
    serif = false,
    showStats = true,
    minHeightClass,
    ariaLabel,
    class: className = '',
    onChange
  }: {
    id?: string;
    value?: string;
    variant?: RichEditorVariant;
    placeholder?: string;
    editable?: boolean;
    serif?: boolean;
    showStats?: boolean;
    minHeightClass?: string;
    ariaLabel?: string;
    class?: string;
    onChange?: (markdown: string) => void;
  } = $props();

  let editorHost = $state<HTMLElement>();
  let bubbleElement = $state<HTMLElement>();
  let editor = $state<Editor | null>(null);
  let revision = $state(0);
  let syncingFromEditor = false;

  const effectiveMinHeight = $derived(
    minHeightClass ?? (variant === 'compact' ? 'min-h-28' : 'min-h-64')
  );

  const wordCount = $derived.by(() => {
    if (revision < 0 || !editor) return 0;
    return editor.storage.characterCount?.words() ?? 0;
  });

  const charCount = $derived.by(() => {
    if (revision < 0 || !editor) return 0;
    return editor.storage.characterCount?.characters() ?? 0;
  });

  /**
  - @author arefin
  - @description Serializes updated editor state back into canonical GFM Markdown without echo loops
  */
  function handleEditorUpdate(instance: Editor): void {
    syncingFromEditor = true;
    const nextMarkdown = instance.getMarkdown().replace(/\n+$/, '');
    value = nextMarkdown;
    onChange?.(nextMarkdown);
    queueMicrotask(() => {
      syncingFromEditor = false;
    });
  }

  onMount(() => {
    if (!editorHost) return;
    const extra: AnyExtension[] = [];
    if (editable) {
      extra.push(createSlashCommandsExtension(variant === 'full'));
      if (bubbleElement) {
        extra.push(
          BubbleMenu.configure({
            element: bubbleElement,
            options: {
              placement: 'top',
              offset: 8
            }
          })
        );
      }
    }

    const attributes: Record<string, string> = {
      class: 'w-full px-3.5 py-3'
    };
    if (id) attributes.id = id;
    if (ariaLabel) attributes['aria-label'] = ariaLabel;

    editor = new Editor({
      element: editorHost,
      editable,
      editorProps: { attributes },
      extensions: createEditorExtensions({ variant, editable, placeholder }, extra),
      content: value ?? '',
      contentType: 'markdown',
      onTransaction: () => {
        revision += 1;
      },
      onUpdate: ({ editor: activeEditor }) => {
        handleEditorUpdate(activeEditor);
      }
    });
  });

  $effect(() => {
    if (!editor || syncingFromEditor) return;
    const next = (value ?? '').replace(/\n+$/, '');
    const current = editor.getMarkdown().replace(/\n+$/, '');
    if (next !== current) {
      editor.commands.setContent(next, { contentType: 'markdown', emitUpdate: false });
      revision += 1;
    }
  });

  onDestroy(() => {
    editor?.destroy();
    editor = null;
  });
</script>

<div
  class={cn(
    'overflow-hidden rounded-xl border border-input bg-card text-foreground transition-colors focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/20',
    serif && 'tiptap-serif',
    variant === 'compact' && 'tiptap-compact',
    className
  )}
>
  {#if editable && variant === 'full'}
    <EditorToolbar {editor} {revision} includeTable={true} />
  {:else if editable && variant === 'compact' && editor}
    <div class="flex items-center justify-between border-b border-border/70 bg-muted/25 px-2.5 py-1">
      <div class="flex items-center gap-0.5">
        <Button
          type="button"
          variant={revision >= 0 && editor.isActive('bold') ? 'secondary' : 'ghost'}
          size="icon-sm"
          class="h-6 w-6"
          aria-label="Bold"
          onclick={() => editor?.chain().focus().toggleBold().run()}
        >
          <Bold class="size-3" />
        </Button>
        <Button
          type="button"
          variant={revision >= 0 && editor.isActive('italic') ? 'secondary' : 'ghost'}
          size="icon-sm"
          class="h-6 w-6"
          aria-label="Italic"
          onclick={() => editor?.chain().focus().toggleItalic().run()}
        >
          <Italic class="size-3" />
        </Button>
        <Button
          type="button"
          variant={revision >= 0 && editor.isActive('bulletList') ? 'secondary' : 'ghost'}
          size="icon-sm"
          class="h-6 w-6"
          aria-label="Bullet list"
          onclick={() => editor?.chain().focus().toggleBulletList().run()}
        >
          <List class="size-3" />
        </Button>
        <Button
          type="button"
          variant={revision >= 0 && editor.isActive('taskList') ? 'secondary' : 'ghost'}
          size="icon-sm"
          class="h-6 w-6"
          aria-label="Checklist"
          onclick={() => editor?.chain().focus().toggleTaskList().run()}
        >
          <ListTodo class="size-3" />
        </Button>
      </div>
      <span class="text-[10px] text-muted-foreground">Type `/` for commands</span>
    </div>
  {/if}

  <div
    bind:this={editorHost}
    class={cn('w-full overflow-y-auto', effectiveMinHeight)}
  ></div>

  {#if editable}
    <EditorBubbleMenu {editor} {revision} bind:element={bubbleElement} />
  {/if}

  {#if showStats && editor}
    <div class="flex items-center justify-between border-t border-border/70 bg-muted/20 px-3 py-1 text-[11px] text-muted-foreground">
      <span>{wordCount} words · {charCount} chars</span>
      <span>GFM Markdown</span>
    </div>
  {/if}
</div>
