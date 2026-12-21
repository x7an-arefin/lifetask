<script lang="ts">
  import { onMount } from 'svelte';
  import FolderKanban from '@lucide/svelte/icons/folder-kanban';
  import Lock from '@lucide/svelte/icons/lock';
  import Pencil from '@lucide/svelte/icons/pencil';
  import Plus from '@lucide/svelte/icons/plus';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import EmptyState from '@shared/components/EmptyState.svelte';
  import PageHeader from '@shared/components/PageHeader.svelte';
  import SkeletonGrid from '@shared/components/SkeletonGrid.svelte';
  import { getSwatchClasses } from '@shared/formatters/colors';
  import * as AlertDialog from '@shared/ui/alert-dialog';
  import { Badge } from '@shared/ui/badge';
  import { Button } from '@shared/ui/button';
  import * as Card from '@shared/ui/card';
  import { NotesService, setNotesService } from '../data_access/notes.service.svelte';
  import NotebookFormSheet from './NotebookFormSheet.svelte';

  const service = setNotesService(new NotesService());
  let deletingNotebookId = $state<string | null>(null);

  /**
  - @author arefin
  - @description Confirms permanent removal of an empty notebook folder
  */
  async function confirmDelete(): Promise<void> {
    if (!deletingNotebookId) return;
    const id = deletingNotebookId;
    deletingNotebookId = null;
    await service.removeNotebook(id);
  }

  onMount(() => {
    service.load();
  });
</script>

<PageHeader
  eyebrow="NOTEBOOK FOLDERS"
  title="Notebooks"
  description="Group notes by domain. Legacy notebook PINs are not enforced."
>
  {#snippet actions()}
    <Button onclick={() => service.openCreateNotebook()}>
      <Plus class="size-4" />
      New Notebook
    </Button>
  {/snippet}
</PageHeader>

{#if service.loading}
  <SkeletonGrid variant="cards" count={6} />
{:else if service.notebooks.length === 0}
  <EmptyState
    icon={FolderKanban}
    title="No notebooks yet"
    description="Create notebooks like Meeting Notes, Essays, or Recipes to organize your knowledge base."
  >
    {#snippet action()}
      <Button onclick={() => service.openCreateNotebook()}>
        <Plus class="size-4" />
        Create First Notebook
      </Button>
    {/snippet}
  </EmptyState>
{:else}
  <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
    {#each service.notebooks as nb (nb.id)}
      {@const count = service.items.filter((n) => n.notebookId === nb.id).length}
      {@const swatch = getSwatchClasses(nb.color)}
      <Card.Root class="flex flex-col justify-between transition-colors hover:border-primary/40">
        <Card.Header>
          <div class="flex items-center justify-between gap-2">
            <div class="flex min-w-0 items-center gap-2.5">
              <span class="size-3 shrink-0 rounded-full {swatch.dotClass}"></span>
              <Card.Title class="truncate">{nb.name}</Card.Title>
            </div>
            {#if nb.isPinLocked}
              <Badge variant="secondary">
                <Lock class="size-3" />
                Legacy PIN (not enforced)
              </Badge>
            {/if}
          </div>
        </Card.Header>
        <Card.Content class="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>{count} {count === 1 ? 'note' : 'notes'}</span>
          <div class="flex items-center gap-1">
            {#if !nb.isPinLocked}
              <Button
                size="sm"
                variant="ghost"
                aria-label="Edit notebook"
                onclick={() => service.openEditNotebook(nb)}
              >
                <Pencil class="size-3.5" />
                Rename
              </Button>
              {#if !count}
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label="Delete notebook"
                  onclick={() => (deletingNotebookId = nb.id)}
                >
                  <Trash2 class="size-3.5 text-destructive" />
                </Button>
              {/if}
            {/if}
            <a href="/notes" class="ml-1 font-medium text-primary hover:underline">Open Notes</a>
          </div>
        </Card.Content>
      </Card.Root>
    {/each}
  </div>
{/if}

<AlertDialog.Root open={deletingNotebookId !== null} onOpenChange={(open) => { if (!open) deletingNotebookId = null; }}>
  <AlertDialog.Content>
    <AlertDialog.Title>Delete Notebook?</AlertDialog.Title>
    <AlertDialog.Description>
      This permanently deletes this empty notebook folder from your workspace.
    </AlertDialog.Description>
    <div class="mt-5 flex justify-end gap-2">
      <AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
      <AlertDialog.Action onclick={confirmDelete}>Delete Notebook</AlertDialog.Action>
    </div>
  </AlertDialog.Content>
</AlertDialog.Root>

<NotebookFormSheet />
