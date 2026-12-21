<script lang="ts">
  import Cake from '@lucide/svelte/icons/cake';
  import Pencil from '@lucide/svelte/icons/pencil';
  import RefreshCw from '@lucide/svelte/icons/refresh-cw';
  import DetailSheet from '@shared/components/DetailSheet.svelte';
  import { RichTextPreview } from '@shared/editor';
  import { getSwatchClasses } from '@shared/formatters/colors';
  import { formatDaysAgo, formatShortDate } from '@shared/formatters/date';
  import { Badge } from '@shared/ui/badge';
  import { Button } from '@shared/ui/button';
  import { Input } from '@shared/ui/input';
  import type { ContactItem, ContactMemoryItem } from '../data_access/people.model';

  let {
    open = $bindable(false),
    person,
    memories = [],
    onEdit,
    onReconnect,
    onAddMemory
  }: {
    open?: boolean;
    person: ContactItem | null;
    memories?: ContactMemoryItem[];
    onEdit?: (person: ContactItem) => void;
    onReconnect?: (personId: string) => void | Promise<void>;
    onAddMemory?: (personId: string, text: string) => void | Promise<void>;
  } = $props();

  let draftMemory = $state('');
  const swatch = $derived(getSwatchClasses(person?.avatarColor ?? 'blue'));

  /**
  - @author arefin
  - @description Submits a new relationship memory inside the contact Quick View sheet
  */
  async function submitMemory(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const content = draftMemory.trim();
    if (!person || !content || !onAddMemory) return;
    draftMemory = '';
    await onAddMemory(person.id, content);
  }
</script>

<DetailSheet
  bind:open
  title={person ? `${person.firstName} ${person.lastName}`.trim() : 'Contact Details'}
  description={person?.reconnectCadence || 'Personal relationship & memories'}
>
  {#snippet headerBadge()}
    {#if person}
      <Badge variant="secondary" class="capitalize">{person.category.replaceAll('_', ' ')}</Badge>
      {#if person.isOverdue}
        <Badge variant="destructive">{person.overdueDays}D Overdue</Badge>
      {/if}
    {/if}
  {/snippet}

  {#if person}
    <div class="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border/70 bg-background/50 p-4">
      <div class="flex items-center gap-3">
        <div class="flex size-12 shrink-0 items-center justify-center rounded-xl border text-lg font-bold {swatch.bgClass} {swatch.borderClass} {swatch.textClass}">
          {person.firstName.charAt(0).toUpperCase()}
        </div>
        <div>
          <p class="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">We Last Connected</p>
          <p class="text-sm font-medium text-foreground">{formatDaysAgo(person.lastConnectedAt)}</p>
          {#if person.nextReconnectAt}
            <p class="text-xs {person.isOverdue ? 'font-medium text-destructive' : 'text-muted-foreground'}">
              Next check-in: {formatShortDate(new Date(person.nextReconnectAt).toISOString().slice(0, 10))}
            </p>
          {/if}
        </div>
      </div>

      {#if onReconnect}
        <Button size="sm" onclick={() => onReconnect(person.id)}>
          <RefreshCw class="size-3.5" />
          Reconnect Today
        </Button>
      {/if}
    </div>

    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div class="rounded-xl border border-border/70 bg-background/50 p-3.5">
        <p class="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Intention</p>
        <p class="mt-1 text-xs font-medium capitalize text-foreground">{person.intention.replaceAll('_', ' ')}</p>
      </div>
      <div class="rounded-xl border border-border/70 bg-background/50 p-3.5">
        <p class="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Birthday</p>
        <p class="mt-1 flex items-center gap-1.5 text-xs font-medium text-foreground">
          <Cake class="size-3.5 text-primary" />
          {person.birthday ? formatShortDate(person.birthday) : 'Not recorded'}
        </p>
      </div>
    </div>

    {#if Object.keys(person.customFields).length > 0}
      <div class="space-y-2 rounded-xl border border-border/70 bg-background/50 p-4">
        <p class="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Structured Details</p>
        <div class="grid grid-cols-1 gap-2">
          {#each Object.entries(person.customFields) as [key, val]}
            <div class="flex items-center justify-between rounded-lg border border-border/60 bg-card px-3 py-2 text-xs">
              <span class="font-medium text-muted-foreground">{key}</span>
              <span class="text-foreground">{val}</span>
            </div>
          {/each}
        </div>
      </div>
    {/if}

    <div class="space-y-3 rounded-xl border border-border/70 bg-background/50 p-4">
      <p class="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Notes & Memories</p>
      {#if onAddMemory}
        <form onsubmit={submitMemory} class="flex items-center gap-2">
          <Input bind:value={draftMemory} placeholder="Capture a conversation highlight..." size="sm" />
          <Button type="submit" size="sm" variant="secondary" disabled={!draftMemory.trim()}>Add</Button>
        </form>
      {/if}
      {#if memories.length === 0}
        <p class="text-xs italic text-muted-foreground">No shared memories logged yet.</p>
      {:else}
        <div class="space-y-2">
          {#each memories as mem (mem.id)}
            <div class="rounded-lg border border-border/70 bg-card p-3 text-xs">
              <RichTextPreview content={mem.content} class="text-xs" />
              <p class="mt-1 text-[10px] text-muted-foreground">{formatShortDate(mem.memoryDate)}</p>
            </div>
          {/each}
        </div>
      {/if}
    </div>
  {/if}

  {#snippet footer()}
    <Button type="button" variant="outline" class="min-h-10" onclick={() => (open = false)}>Close</Button>
    {#if person && onEdit}
      <Button
        type="button"
        class="min-h-10"
        onclick={() => {
          const target = person;
          open = false;
          onEdit(target);
        }}
      >
        <Pencil class="size-4" />
        Edit Contact
      </Button>
    {/if}
  {/snippet}
</DetailSheet>
