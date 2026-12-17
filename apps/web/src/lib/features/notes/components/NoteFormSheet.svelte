<script lang="ts">
  import FormSheet from '@shared/components/FormSheet.svelte';
  import { Input } from '@shared/ui/input';
  import { Textarea } from '@shared/ui/textarea';
  import { Label } from '@shared/ui/label';
  import { Switch } from '@shared/ui/switch';
  import { getNotesService } from '../data_access/notes.service.svelte';

  const service = getNotesService();
</script>

<FormSheet
  bind:open={service.sheetOpen}
  title={service.editingId ? 'Edit Note' : 'Create Note'}
  description="End-to-end encrypted Markdown note with tags, pinning, and template support."
  submitLabel={service.editingId ? 'Save Note' : 'Create Note'}
  submitting={service.isSubmitting}
  onSubmit={(event) => service.submitForm(event)}
>
  <div class="flex flex-col gap-2">
    <Label for="note-notebook">Notebook</Label>
    <select
      id="note-notebook"
      bind:value={service.formNotebookId}
      class="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <option value="">No notebook</option>
      {#each service.notebooks as nb (nb.id)}
        <option value={nb.id}>{nb.name}</option>
      {/each}
    </select>
  </div>

  <div class="flex flex-col gap-2">
    <Label for="note-title">Note Title</Label>
    <Input id="note-title" bind:value={service.formTitle} placeholder="e.g., Q4 Architecture Notes" required />
  </div>

  <div class="flex flex-col gap-2">
    <Label for="note-tags">Tags (comma-separated)</Label>
    <Input id="note-tags" bind:value={service.formTagsText} placeholder="architecture, sync, planning" />
  </div>

  <div class="flex flex-col gap-2">
    <Label for="note-content">Markdown Content</Label>
    <Textarea
      id="note-content"
      bind:value={service.formContent}
      placeholder="Write with Markdown headings, checklists (- [ ]), code blocks, and links..."
      class="min-h-64"
    />
  </div>

  <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
    <div class="flex items-center justify-between rounded-lg border border-border bg-background px-3 py-2.5">
      <Label for="note-pin" class="cursor-pointer">Pin Note</Label>
      <Switch id="note-pin" bind:checked={service.formIsPinned} />
    </div>
    <div class="flex items-center justify-between rounded-lg border border-border bg-background px-3 py-2.5">
      <Label for="note-template" class="cursor-pointer">Mark as Template</Label>
      <Switch id="note-template" bind:checked={service.formIsTemplate} />
    </div>
  </div>
</FormSheet>
