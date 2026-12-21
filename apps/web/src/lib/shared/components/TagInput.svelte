<script lang="ts">
  import X from '@lucide/svelte/icons/x';
  import Tag from '@lucide/svelte/icons/tag';
  import { Badge } from '@shared/ui/badge';
  import { cn } from '@shared/utils';

  let {
    value = $bindable(''),
    suggestions = [],
    placeholder = 'Type tag and press Enter...',
    id,
    class: className = ''
  }: {
    value?: string;
    suggestions?: string[];
    placeholder?: string;
    id?: string;
    class?: string;
  } = $props();

  let draft = $state('');
  let focused = $state(false);
  let committedTags = $state<string[]>([]);
  let lastSyncedValue = '';

  $effect(() => {
    if (value === lastSyncedValue) return;
    lastSyncedValue = value;
    committedTags = value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    draft = '';
  });

  const availableSuggestions = $derived(
    suggestions
      .filter(
        (item) =>
          !committedTags.includes(item) &&
          (!draft.trim() || item.toLowerCase().includes(draft.trim().toLowerCase()))
      )
      .slice(0, 6)
  );

  /**
  - @author arefin
  - @description Synchronizes committed tag chips and pending draft text to the bound string
  */
  function syncValue(nextTags: string[], pendingDraft = draft): void {
    const merged = pendingDraft.trim()
      ? [...new Set([...nextTags, ...pendingDraft.split(',').map((t) => t.trim()).filter(Boolean)])]
      : nextTags;
    const nextStr = merged.join(', ');
    lastSyncedValue = nextStr;
    value = nextStr;
  }

  /**
  - @author arefin
  - @description Commits one or more tags into chips and clears the text input
  */
  function addTags(raw: string): void {
    const incoming = raw
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    if (incoming.length === 0) return;
    committedTags = [...new Set([...committedTags, ...incoming])];
    draft = '';
    syncValue(committedTags, '');
  }

  /**
  - @author arefin
  - @description Removes a single tag chip from the committed tag list
  */
  function removeTag(target: string): void {
    committedTags = committedTags.filter((item) => item !== target);
    syncValue(committedTags);
  }

  /**
  - @author arefin
  - @description Handles Enter, comma, and Backspace interactions inside the tag input
  */
  function handleKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' || event.key === ',') {
      if (draft.trim()) {
        event.preventDefault();
        addTags(draft);
      }
    } else if (event.key === 'Backspace' && !draft && committedTags.length > 0) {
      removeTag(committedTags[committedTags.length - 1]);
    }
  }
</script>

<div class={cn('flex flex-col gap-2', className)}>
  <div
    class={cn(
      'flex min-h-10 flex-wrap items-center gap-1.5 rounded-lg border border-input bg-background px-2.5 py-1.5 transition-colors',
      focused && 'ring-2 ring-ring'
    )}
  >
    <Tag class="size-3.5 shrink-0 text-muted-foreground" />
    {#each committedTags as tag (tag)}
      <Badge variant="secondary" class="gap-1 py-0.5 pl-2.5 pr-1 text-xs">
        <span>{tag}</span>
        <button
          type="button"
          onclick={() => removeTag(tag)}
          class="rounded-full p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"
          aria-label="Remove tag {tag}"
        >
          <X class="size-3" />
        </button>
      </Badge>
    {/each}
    <input
      {id}
      bind:value={draft}
      onfocus={() => (focused = true)}
      oninput={() => syncValue(committedTags, draft)}
      onblur={() => {
        focused = false;
        if (draft.trim()) addTags(draft);
      }}
      onkeydown={handleKeydown}
      placeholder={committedTags.length === 0 ? placeholder : 'Add tag...'}
      class="min-w-28 flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
    />
  </div>
  {#if availableSuggestions.length > 0}
    <div class="flex flex-wrap items-center gap-1.5">
      <span class="text-[11px] text-muted-foreground">Suggestions:</span>
      {#each availableSuggestions as suggestion (suggestion)}
        <button
          type="button"
          onclick={() => addTags(suggestion)}
          class="rounded-full border border-border bg-card px-2 py-0.5 text-[11px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          + {suggestion}
        </button>
      {/each}
    </div>
  {/if}
</div>
