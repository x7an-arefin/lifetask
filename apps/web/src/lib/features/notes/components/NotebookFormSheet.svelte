<script lang="ts">
  import FormSheet from '@shared/components/FormSheet.svelte';
  import { SWATCH_COLORS } from '@shared/formatters/colors';
  import { Input } from '@shared/ui/input';
  import { Label } from '@shared/ui/label';
  import { getNotesService } from '../data_access/notes.service.svelte';

  const service = getNotesService();
</script>

<FormSheet
  bind:open={service.notebookSheetOpen}
  title={service.editingNotebook ? 'Edit Notebook' : 'Create Notebook'}
  description="Group knowledge-base notes by domain, project, or ongoing topic."
  submitLabel={service.editingNotebook ? 'Save Notebook' : 'Create Notebook'}
  submitting={service.isSubmittingNotebook}
  onSubmit={(event) => service.createNotebook(event)}
>
  <div class="flex flex-col gap-4 rounded-xl border border-border/70 bg-background/50 p-4">
    <div class="flex flex-col gap-2">
      <Label for="notebook-name">Notebook Name</Label>
      <Input
        id="notebook-name"
        bind:value={service.newNotebookName}
        placeholder="New notebook name..."
        required
      />
    </div>

    <div class="flex flex-col gap-2">
      <Label>Notebook Color</Label>
      <div class="flex flex-wrap gap-2">
        {#each SWATCH_COLORS as swatch}
          <button
            type="button"
            onclick={() => (service.newNotebookColor = swatch.id)}
            class="flex min-h-9 items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors {service.newNotebookColor === swatch.id
              ? 'border-primary bg-primary/15 text-foreground'
              : 'border-border bg-background text-muted-foreground hover:bg-accent'}"
          >
            <span class="size-2.5 rounded-full {swatch.dotClass}"></span>
            {swatch.label}
          </button>
        {/each}
      </div>
    </div>
  </div>
</FormSheet>
