<script lang="ts">
  import { onMount } from 'svelte';
  import Plus from '@lucide/svelte/icons/plus';
  import FileText from '@lucide/svelte/icons/file-text';
  import Pin from '@lucide/svelte/icons/pin';
  import { vault } from '@core/vault/vault.svelte';
  import Share2 from '@lucide/svelte/icons/share-2';
  import Pencil from '@lucide/svelte/icons/pencil';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import Search from '@lucide/svelte/icons/search';
  import Link2 from '@lucide/svelte/icons/link-2';
  import Check from '@lucide/svelte/icons/check';
  import * as Card from '@shared/ui/card';
  import { Button } from '@shared/ui/button';
  import { Badge } from '@shared/ui/badge';
  import { Input } from '@shared/ui/input';
  import PageHeader from '@shared/components/PageHeader.svelte';
  import EmptyState from '@shared/components/EmptyState.svelte';
  import SkeletonGrid from '@shared/components/SkeletonGrid.svelte';
  import { NotesService, setNotesService } from '../data_access/notes.service.svelte';
  import NoteFormSheet from './NoteFormSheet.svelte';

  const service = setNotesService(new NotesService());

  onMount(() => {
    service.load();
  });
</script>

<PageHeader
  eyebrow="ENCRYPTED KNOWLEDGE BASE"
  title="Notes"
  description="Organize reference notes into Notebooks with tags, pinning, templates, and read-only public links."
>
  {#snippet actions()}
    <div class="relative w-full sm:w-52">
      <Search class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input bind:value={service.searchQuery} placeholder="Search notes..." class="pl-9" />
    </div>
    <select
      bind:value={service.selectedNotebookId}
      class="h-10 rounded-lg border border-input bg-card px-3 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      aria-label="Filter by notebook"
    >
      <option value="">All notebooks</option>
      {#each service.notebooks as nb (nb.id)}
        <option value={nb.id}>{nb.name}</option>
      {/each}
    </select>
    <Button onclick={() => service.openCreate()}>
      <Plus class="size-4" />
      New Note
    </Button>
  {/snippet}
</PageHeader>

{#if service.loading}
  <SkeletonGrid variant="cards" count={6} />
{:else if service.filteredNotes.length === 0}
  <EmptyState
    icon={FileText}
    title="No notes yet"
    description="Capture structured Markdown notes, meeting agendas, and reusable templates."
  >
    {#snippet action()}
      <Button onclick={() => service.openCreate()}>
        <Plus class="size-4" />
        Create First Note
      </Button>
    {/snippet}
  </EmptyState>
{:else}
  <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
    <div class="flex flex-col gap-2.5 lg:col-span-4">
      {#each service.filteredNotes as note (note.id)}
        {@const active = service.activeNote?.id === note.id}
        <button
          type="button"
          onclick={() => (service.selectedNoteId = note.id)}
          class="flex flex-col gap-1.5 rounded-xl border p-4 text-left transition-colors {active
            ? 'border-primary bg-primary/10'
            : 'border-border bg-card hover:bg-accent/40'}"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="truncate text-sm font-semibold text-foreground">{note.title}</span>
            {#if note.isPinned}
              <Pin class="size-3.5 shrink-0 text-primary" />
            {/if}
          </div>
          <p class="line-clamp-2 text-xs text-muted-foreground">{note.content || 'Empty note'}</p>
          <div class="flex flex-wrap items-center gap-1.5 pt-1">
            {#if note.isTemplate}
              <Badge variant="default">Template</Badge>
            {/if}
            {#each note.tags.slice(0, 3) as tag}
              <Badge variant="secondary">{tag}</Badge>
            {/each}
          </div>
        </button>
      {/each}
    </div>

    <div class="lg:col-span-8">
      {#if service.activeNote}
        {@const note = service.activeNote}
        <Card.Root>
          <Card.Header class="border-b border-border/70 pb-4">
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 class="font-reflection text-3xl text-foreground">{note.title}</h2>
                <div class="mt-2 flex flex-wrap items-center gap-1.5">
                  {#each note.tags as tag}
                    <Badge variant="secondary">{tag}</Badge>
                  {/each}
                  <span class="text-xs text-muted-foreground">{note.wordCount} words</span>
                </div>
              </div>
              <div class="flex items-center gap-1">
                <Button size="sm" variant="ghost" onclick={() => service.togglePin(note)} title="Pin note">
                  <Pin class="size-4 {note.isPinned ? 'text-primary' : ''}" />
                </Button>
                <Button size="sm" variant="ghost" onclick={() => service.copyDeepLink(note.id)} title="Copy deep link">
                  <Link2 class="size-4" />
                </Button>
                <Button size="sm" variant="ghost" disabled={!!vault.record} onclick={() => service.sharePublic(note.id)} title={vault.record ? 'Sharing disabled for protected workspaces' : 'Share public link'}>
                  <Share2 class="size-4" />
                </Button>
                <Button size="sm" variant="ghost" onclick={() => service.openEdit(note)} title="Edit note">
                  <Pencil class="size-4" />
                </Button>
                <Button size="sm" variant="ghost" onclick={() => service.deleteNote(note.id)} title="Delete note">
                  <Trash2 class="size-4 text-destructive" />
                </Button>
              </div>
            </div>
          </Card.Header>
          <Card.Content class="pt-6">
            {#if !note.content}
              <p class="text-sm text-muted-foreground">No content yet. Click Edit to write.</p>
            {:else}
              <div class="flex flex-col gap-1.5 text-sm leading-relaxed text-foreground">
                {#each note.content.split('\n') as line, idx}
                  {#if /^\s*-\s+\[\s\]\s+/.test(line) || /^\s*-\s+\[[xX]\]\s+/.test(line)}
                    {@const checked = /^\s*-\s+\[[xX]\]\s+/.test(line)}
                    {@const label = line.replace(/^\s*-\s+\[[ xX]\]\s+/, '')}
                    <button
                      type="button"
                      onclick={() => service.toggleChecklistLine(note, idx)}
                      class="flex items-center gap-2.5 rounded-lg px-2 py-1 text-left transition-colors hover:bg-accent/50"
                    >
                      <span
                        class="flex size-4 shrink-0 items-center justify-center rounded border {checked
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-input bg-background'}"
                      >
                        {#if checked}
                          <Check class="size-3" />
                        {/if}
                      </span>
                      <span class={checked ? 'line-through text-muted-foreground' : 'text-foreground'}>
                        {label}
                      </span>
                    </button>
                  {:else if line.startsWith('# ')}
                    <h3 class="mt-2 text-lg font-semibold text-foreground">{line.slice(2)}</h3>
                  {:else if line.startsWith('## ')}
                    <h4 class="mt-2 text-base font-semibold text-foreground">{line.slice(3)}</h4>
                  {:else if line.trim() === ''}
                    <div class="h-2"></div>
                  {:else}
                    <p class="text-foreground/90">{line}</p>
                  {/if}
                {/each}
              </div>
            {/if}
          </Card.Content>
        </Card.Root>
      {/if}
    </div>
  </div>
{/if}

<NoteFormSheet />
