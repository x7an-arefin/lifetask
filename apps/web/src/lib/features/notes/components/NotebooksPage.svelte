<script lang="ts">
  import { onMount } from 'svelte';
  import FolderKanban from '@lucide/svelte/icons/folder-kanban';
  import Lock from '@lucide/svelte/icons/lock';
  import Plus from '@lucide/svelte/icons/plus';
  import * as Card from '@shared/ui/card';
  import { Button } from '@shared/ui/button';
  import { Input } from '@shared/ui/input';
  import { Badge } from '@shared/ui/badge';
  import PageHeader from '@shared/components/PageHeader.svelte';
  import EmptyState from '@shared/components/EmptyState.svelte';
  import SkeletonGrid from '@shared/components/SkeletonGrid.svelte';
  import { NotesService, setNotesService } from '../data_access/notes.service.svelte';

  const service = setNotesService(new NotesService());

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
    <form onsubmit={(event) => service.createNotebook(event)} class="flex items-center gap-2">
      <Input bind:value={service.newNotebookName} placeholder="New notebook name..." class="w-52" />
      <Button type="submit">
        <Plus class="size-4" />
        {service.editingNotebook ? 'Save' : 'Add'}
      </Button>
      {#if service.editingNotebook}
        <Button variant="ghost" type="button" onclick={() => { service.editingNotebook = null; service.newNotebookName = ''; }}>Cancel</Button>
      {/if}
    </form>
  {/snippet}
</PageHeader>

{#if service.loading}
  <SkeletonGrid variant="cards" count={6} />
{:else if service.notebooks.length === 0}
  <EmptyState
    icon={FolderKanban}
    title="No notebooks yet"
    description="Create notebooks like Meeting Notes, Essays, or Recipes to organize your knowledge base."
  />
{:else}
  <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
    {#each service.notebooks as nb (nb.id)}
      {@const count = service.items.filter((n) => n.notebookId === nb.id).length}
      <Card.Root>
        <Card.Header>
          <div class="flex items-center justify-between">
            <Card.Title>{nb.name}</Card.Title>
            {#if nb.isPinLocked}
              <Badge variant="secondary">
                <Lock class="size-3" />
                Legacy PIN (not enforced)
              </Badge>
            {/if}
          </div>
        </Card.Header>
        <Card.Content class="flex items-center justify-between text-xs text-muted-foreground">
          <span>{count} {count === 1 ? 'note' : 'notes'}</span>
          {#if !nb.isPinLocked && !service.editingNotebook}
            <Button size="sm" variant="ghost" aria-label="Edit notebook" onclick={() => { service.editingNotebook = nb.id; service.newNotebookName = nb.name; }}>Rename</Button>
            {#if !count}
              <Button size="sm" variant="ghost" aria-label="Delete notebook" onclick={() => service.removeNotebook(nb.id)}>Delete</Button>
            {/if}
          {/if}
          <a href="/notes" class="font-medium text-primary hover:underline">Open Notes</a>
        </Card.Content>
      </Card.Root>
    {/each}
  </div>
{/if}
