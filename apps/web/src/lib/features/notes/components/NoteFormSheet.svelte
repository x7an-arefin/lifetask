<script lang="ts">
  import FormSheet from '@shared/components/FormSheet.svelte';
  import SelectField from '@shared/components/SelectField.svelte';
  import TagInput from '@shared/components/TagInput.svelte';
  import { RichTextEditor } from '@shared/editor';
  import { dotColor } from '@shared/formatters/colors';
  import { Input } from '@shared/ui/input';
  import { Label } from '@shared/ui/label';
  import { Switch } from '@shared/ui/switch';
  import { getNotesService } from '../data_access/notes.service.svelte';

  const service = getNotesService();

  const notebookOptions = $derived([
    { value: '', label: 'No notebook' },
    ...service.notebooks.map((nb) => ({
      value: nb.id,
      label: nb.name,
      dotClass: dotColor(nb.color)
    }))
  ]);

  const suggestedTags = $derived([
    ...new Set(service.items.flatMap((note) => note.tags))
  ]);
</script>

<FormSheet
  bind:open={service.sheetOpen}
  title={service.editingId ? 'Edit Note' : 'Create Note'}
  description="GFM Markdown note with interactive checklists, tags, pinning, and template support."
  submitLabel={service.editingId ? 'Save Note' : 'Create Note'}
  submitting={service.isSubmitting}
  onSubmit={(event) => service.submitForm(event)}
>
  <section class="space-y-4 rounded-xl border border-border/70 bg-background/50 p-4">
    <p class="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Organization</p>
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div class="flex flex-col gap-2">
        <Label for="note-notebook">Notebook</Label>
        <SelectField
          id="note-notebook"
          bind:value={service.formNotebookId}
          options={notebookOptions}
          searchable={notebookOptions.length > 5}
          placeholder="No notebook"
        />
      </div>

      <div class="flex flex-col gap-2">
        <Label for="note-title">Note Title</Label>
        <Input id="note-title" bind:value={service.formTitle} placeholder="e.g., Q4 Architecture Notes" required />
      </div>
    </div>

    <div class="flex flex-col gap-2">
      <Label for="note-tags">Tags</Label>
      <TagInput
        id="note-tags"
        bind:value={service.formTagsText}
        suggestions={suggestedTags}
        placeholder="architecture, sync, planning..."
      />
    </div>
  </section>

  <section class="space-y-3 rounded-xl border border-border/70 bg-background/50 p-4">
    <Label for="note-content">Markdown Content</Label>
    <RichTextEditor
      id="note-content"
      variant="full"
      bind:value={service.formContent}
      placeholder="Write or type '/' for headings, checklists, tables, and code blocks..."
      minHeightClass="min-h-64"
    />
  </section>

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
