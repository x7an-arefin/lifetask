<script lang="ts">
  import { onMount } from 'svelte';
  import Copy from '@lucide/svelte/icons/copy';
  import Eye from '@lucide/svelte/icons/eye';
  import FileText from '@lucide/svelte/icons/file-text';
  import Link2 from '@lucide/svelte/icons/link-2';
  import Pencil from '@lucide/svelte/icons/pencil';
  import Pin from '@lucide/svelte/icons/pin';
  import Plus from '@lucide/svelte/icons/plus';
  import Search from '@lucide/svelte/icons/search';
  import Share2 from '@lucide/svelte/icons/share-2';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import { vault } from '@core/vault/vault.svelte';
  import EmptyState from '@shared/components/EmptyState.svelte';
  import PageHeader from '@shared/components/PageHeader.svelte';
  import SelectField from '@shared/components/SelectField.svelte';
  import SkeletonGrid from '@shared/components/SkeletonGrid.svelte';
  import {
    RichTextEditor,
    RichTextPreview,
    extractChecklistStats,
    extractMarkdownHeadings
  } from '@shared/editor';
  import { dotColor } from '@shared/formatters/colors';
  import * as AlertDialog from '@shared/ui/alert-dialog';
  import { Badge } from '@shared/ui/badge';
  import { Button } from '@shared/ui/button';
  import * as Card from '@shared/ui/card';
  import { Input } from '@shared/ui/input';
  import { Progress } from '@shared/ui/progress';
  import * as ToggleGroup from '@shared/ui/toggle-group';
  import type { NoteItem } from '../data_access/notes.model';
  import { NotesService, setNotesService } from '../data_access/notes.service.svelte';
  import { notesTransformService } from '../data_access/notes-transform.service';
  import NoteFormSheet from './NoteFormSheet.svelte';
  import NoteQuickViewSheet from './NoteQuickViewSheet.svelte';
  import NoteShareSheet from './NoteShareSheet.svelte';

  const service = setNotesService(new NotesService());

  let detailMode = $state<'preview' | 'edit'>('preview');
  let draftContent = $state('');
  let deletingNote = $state<NoteItem | null>(null);

  const notebookOptions = $derived([
    { value: '', label: 'All notebooks' },
    ...service.notebooks.map((nb) => ({
      value: nb.id,
      label: nb.name,
      dotClass: dotColor(nb.color)
    }))
  ]);

  $effect(() => {
    const active = service.activeNote;
    if (active) {
      draftContent = active.content;
    }
  });

  /**
  - @author arefin
  - @description Saves inline live-editor Markdown changes back to the currently selected note
  */
  async function saveInlineContent(): Promise<void> {
    if (!service.activeNote) return;
    await service.updateActiveContent(service.activeNote, draftContent);
    detailMode = 'preview';
  }

  /**
  - @author arefin
  - @description Confirms permanent note deletion and closes the alert modal
  */
  async function confirmDelete(): Promise<void> {
    if (!deletingNote) return;
    const id = deletingNote.id;
    deletingNote = null;
    await service.deleteNote(id);
  }

  onMount(() => {
    service.load();
  });
</script>

<PageHeader
  eyebrow="ENCRYPTED KNOWLEDGE BASE"
  title="Notes"
  description="Rich GFM Markdown notes with live checklists, templates, notebooks, and read-only web shares."
>
  {#snippet actions()}
    <div class="relative w-full sm:w-52">
      <Search class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input bind:value={service.searchQuery} placeholder="Search notes..." class="pl-9" />
    </div>
    <div class="w-44">
      <SelectField
        bind:value={service.selectedNotebookId}
        options={notebookOptions}
        searchable={notebookOptions.length > 6}
        aria-label="Filter by notebook"
      />
    </div>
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
        {@const excerpt = notesTransformService.excerpt(note.content, 110)}
        {@const tasks = extractChecklistStats(note.content)}
        <div
          class="flex items-start gap-2 rounded-xl border p-4 transition-colors {active
            ? 'border-primary bg-primary/10'
            : 'border-border bg-card hover:bg-accent/40'}"
        >
          <button
            type="button"
            onclick={() => {
              service.selectedNoteId = note.id;
              detailMode = 'preview';
            }}
            class="flex min-w-0 flex-1 flex-col gap-1.5 text-left"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="truncate text-sm font-semibold text-foreground">{note.title}</span>
              {#if note.isPinned}
                <Pin class="size-3.5 shrink-0 text-primary" />
              {/if}
            </div>
            <p class="line-clamp-2 text-xs text-muted-foreground">{excerpt || 'Empty note'}</p>
            <div class="flex flex-wrap items-center gap-1.5 pt-1">
              {#if note.isTemplate}
                <Badge variant="default">Template</Badge>
              {/if}
              {#if tasks.total > 0}
                <Badge variant="outline">{tasks.completed}/{tasks.total} checks</Badge>
              {/if}
              {#each note.tags.slice(0, 3) as tag}
                <Badge variant="secondary">{tag}</Badge>
              {/each}
            </div>
          </button>
          <Button
            size="icon-sm"
            variant="ghost"
            class="shrink-0 lg:hidden"
            aria-label={`Quick inspect ${note.title}`}
            onclick={() => service.openQuickView(note)}
          >
            <Eye class="size-4" />
          </Button>
        </div>
      {/each}
    </div>

    <div class="lg:col-span-8">
      {#if service.activeNote}
        {@const note = service.activeNote}
        {@const headings = extractMarkdownHeadings(note.content)}
        {@const checklist = extractChecklistStats(note.content)}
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
                  {#if checklist.total > 0}
                    <span class="text-xs text-muted-foreground">
                      · {checklist.completed}/{checklist.total} completed
                    </span>
                  {/if}
                </div>
                {#if checklist.total > 0}
                  <div class="mt-2 w-48">
                    <Progress value={Math.round((checklist.completed / checklist.total) * 100)} class="h-1.5" />
                  </div>
                {/if}
              </div>

              <div class="flex flex-wrap items-center gap-1.5">
                <ToggleGroup.Root
                  type="single"
                  value={detailMode}
                  onValueChange={(next) => {
                    if (next === 'preview' || next === 'edit') detailMode = next;
                  }}
                >
                  <ToggleGroup.Item value="preview" class="gap-1">
                    <Eye class="size-3.5" />
                    Read
                  </ToggleGroup.Item>
                  <ToggleGroup.Item value="edit" class="gap-1">
                    <Pencil class="size-3.5" />
                    Write
                  </ToggleGroup.Item>
                </ToggleGroup.Root>

                {#if note.isTemplate}
                  <Button size="sm" variant="secondary" onclick={() => service.instantiateTemplate(note)}>
                    <Copy class="size-3.5" />
                    Use Template
                  </Button>
                {/if}

                <Button
                  size="sm"
                  variant="ghost"
                  onclick={() => service.openQuickView(note)}
                  title="Quick view note"
                  aria-label="Quick view note"
                >
                  <Eye class="size-4" />
                </Button>
                <Button size="sm" variant="ghost" onclick={() => service.togglePin(note)} title="Pin note">
                  <Pin class="size-4 {note.isPinned ? 'text-primary' : ''}" />
                </Button>
                <Button size="sm" variant="ghost" onclick={() => service.copyDeepLink(note.id)} title="Copy deep link">
                  <Link2 class="size-4" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={!!vault.record}
                  onclick={() => service.openShareSheet(note)}
                  title={vault.record ? 'Sharing disabled for protected workspaces' : 'Share public link'}
                >
                  <Share2 class="size-4" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onclick={() => service.openEdit(note)}
                  title="Edit metadata"
                  aria-label="Edit note"
                >
                  <Pencil class="size-4" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onclick={() => (deletingNote = note)}
                  title="Delete note"
                  aria-label="Delete note"
                >
                  <Trash2 class="size-4 text-destructive" />
                </Button>
              </div>
            </div>

            {#if headings.length >= 2 && detailMode === 'preview'}
              <div class="mt-3 flex flex-wrap gap-1.5 border-t border-border/50 pt-3">
                {#each headings as heading}
                  <Badge variant="outline" class="text-[11px] font-normal">
                    {'#'.repeat(heading.level)} {heading.text}
                  </Badge>
                {/each}
              </div>
            {/if}
          </Card.Header>

          <Card.Content class="pt-6">
            {#if detailMode === 'edit'}
              <div class="space-y-3">
                <RichTextEditor
                  variant="full"
                  bind:value={draftContent}
                  minHeightClass="min-h-80"
                />
                <div class="flex justify-end gap-2">
                  <Button variant="outline" onclick={() => { draftContent = note.content; detailMode = 'preview'; }}>
                    Cancel
                  </Button>
                  <Button onclick={saveInlineContent}>Save Note Content</Button>
                </div>
              </div>
            {:else}
              <RichTextPreview
                content={note.content}
                emptyText="No content yet. Switch to Write mode or click Edit to start writing."
                onToggleTask={(index, checked) => service.toggleChecklistTask(note, index, checked)}
              />
            {/if}
          </Card.Content>
        </Card.Root>
      {/if}
    </div>
  </div>
{/if}

<AlertDialog.Root open={deletingNote !== null} onOpenChange={(open) => { if (!open) deletingNote = null; }}>
  <AlertDialog.Content>
    <AlertDialog.Title>Delete note "{deletingNote?.title}"?</AlertDialog.Title>
    <AlertDialog.Description>
      This permanently deletes the note and any associated content from your workspace.
    </AlertDialog.Description>
    <div class="mt-5 flex justify-end gap-2">
      <AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
      <AlertDialog.Action onclick={confirmDelete}>Delete Note</AlertDialog.Action>
    </div>
  </AlertDialog.Content>
</AlertDialog.Root>

<NoteQuickViewSheet
  bind:open={service.quickViewOpen}
  note={service.quickViewNote}
  onEdit={(note) => service.openEdit(note)}
  onShare={(note) => service.openShareSheet(note)}
  onTogglePin={(note) => service.togglePin(note)}
  onCopyDeepLink={(id) => service.copyDeepLink(id)}
  onToggleTask={(note, index, checked) => service.toggleChecklistTask(note, index, checked)}
/>

<NoteShareSheet />

<NoteFormSheet />
