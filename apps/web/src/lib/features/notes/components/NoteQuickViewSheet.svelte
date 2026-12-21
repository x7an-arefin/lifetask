<script lang="ts">
  import Link2 from '@lucide/svelte/icons/link-2';
  import Pencil from '@lucide/svelte/icons/pencil';
  import Pin from '@lucide/svelte/icons/pin';
  import Share2 from '@lucide/svelte/icons/share-2';
  import { vault } from '@core/vault/vault.svelte';
  import DetailSheet from '@shared/components/DetailSheet.svelte';
  import { RichTextPreview, extractChecklistStats, extractMarkdownHeadings } from '@shared/editor';
  import { Badge } from '@shared/ui/badge';
  import { Button } from '@shared/ui/button';
  import { Progress } from '@shared/ui/progress';
  import type { NoteItem } from '../data_access/notes.model';

  let {
    open = $bindable(false),
    note,
    onEdit,
    onShare,
    onTogglePin,
    onCopyDeepLink,
    onToggleTask
  }: {
    open?: boolean;
    note: NoteItem | null;
    onEdit?: (note: NoteItem) => void;
    onShare?: (note: NoteItem) => void;
    onTogglePin?: (note: NoteItem) => void;
    onCopyDeepLink?: (noteId: string) => void;
    onToggleTask?: (note: NoteItem, index: number, checked: boolean) => void;
  } = $props();

  const checklist = $derived(note ? extractChecklistStats(note.content) : { completed: 0, total: 0 });
  const headings = $derived(note ? extractMarkdownHeadings(note.content) : []);
</script>

<DetailSheet
  bind:open
  title={note?.title ?? 'Note Quick View'}
  description={note ? `${note.wordCount} words` : 'Encrypted Markdown Note'}
>
  {#snippet headerBadge()}
    {#if note?.isPinned}
      <Badge variant="default">Pinned</Badge>
    {/if}
    {#if note?.isTemplate}
      <Badge variant="secondary">Template</Badge>
    {/if}
  {/snippet}

  {#if note}
    <div class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-background/50 p-3">
      <div class="flex flex-wrap items-center gap-1.5">
        {#if note.tags.length === 0}
          <span class="text-xs text-muted-foreground">Untagged</span>
        {:else}
          {#each note.tags as tag}
            <Badge variant="secondary">{tag}</Badge>
          {/each}
        {/if}
      </div>
      <div class="flex items-center gap-1">
        {#if onTogglePin}
          <Button size="sm" variant="ghost" onclick={() => onTogglePin(note)} aria-label="Toggle note pin">
            <Pin class="size-3.5 {note.isPinned ? 'text-primary' : ''}" />
          </Button>
        {/if}
        {#if onCopyDeepLink}
          <Button size="sm" variant="ghost" onclick={() => onCopyDeepLink(note.id)} aria-label="Copy deep link">
            <Link2 class="size-3.5" />
          </Button>
        {/if}
        {#if onShare}
          <Button
            size="sm"
            variant="ghost"
            disabled={!!vault.record}
            onclick={() => {
              const target = note;
              open = false;
              onShare(target);
            }}
            aria-label="Manage public share"
          >
            <Share2 class="size-3.5" />
          </Button>
        {/if}
      </div>
    </div>

    {#if checklist.total > 0}
      <div class="space-y-1.5 rounded-xl border border-border/70 bg-background/50 p-4">
        <div class="flex items-center justify-between text-xs">
          <span class="font-medium text-muted-foreground">Checklist Progress</span>
          <span class="font-semibold text-foreground">{checklist.completed}/{checklist.total}</span>
        </div>
        <Progress value={Math.round((checklist.completed / checklist.total) * 100)} class="h-1.5" />
      </div>
    {/if}

    {#if headings.length >= 2}
      <div class="flex flex-wrap gap-1.5">
        {#each headings as heading}
          <Badge variant="outline" class="text-[11px] font-normal">
            {'#'.repeat(heading.level)} {heading.text}
          </Badge>
        {/each}
      </div>
    {/if}

    <div class="rounded-xl border border-border/70 bg-background/50 p-4">
      <RichTextPreview
        content={note.content}
        emptyText="No content yet. Click Edit Note to start writing."
        onToggleTask={(index, checked) => onToggleTask?.(note, index, checked)}
      />
    </div>
  {/if}

  {#snippet footer()}
    <Button type="button" variant="outline" class="min-h-10" onclick={() => (open = false)}>Close</Button>
    {#if note && onEdit}
      <Button
        type="button"
        class="min-h-10"
        onclick={() => {
          const target = note;
          open = false;
          onEdit(target);
        }}
      >
        <Pencil class="size-4" />
        Edit Note
      </Button>
    {/if}
  {/snippet}
</DetailSheet>
