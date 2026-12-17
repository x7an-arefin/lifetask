<script lang="ts">
  import FormSheet from '@shared/components/FormSheet.svelte';
  import { Input } from '@shared/ui/input';
  import { Textarea } from '@shared/ui/textarea';
  import { Label } from '@shared/ui/label';
  import { Switch } from '@shared/ui/switch';
  import { getJournalService } from '../data_access/journal.service.svelte';

  const service = getJournalService();
</script>

<FormSheet
  bind:open={service.sheetOpen}
  title={service.editingId ? 'Edit Journal Entry' : 'New Journal Entry'}
  description="Private end-to-end encrypted reflection synchronized with your daily mood."
  submitLabel={service.editingId ? 'Save Entry' : 'Save Reflection'}
  submitting={service.isSubmitting}
  onSubmit={(event) => service.submitForm(event)}
>
  <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
    <div class="flex flex-col gap-2">
      <Label for="journal-date">Entry Date</Label>
      <Input id="journal-date" type="date" bind:value={service.formDate} required />
    </div>
    <div class="flex flex-col gap-2">
      <Label for="journal-title">Title (Optional)</Label>
      <Input id="journal-title" bind:value={service.formTitle} placeholder="A quiet Thursday..." />
    </div>
  </div>

  <div class="flex flex-col gap-2">
    <Label for="journal-content">Reflection</Label>
    <Textarea
      id="journal-content"
      bind:value={service.formContent}
      placeholder="What are you grateful for today? What felt meaningful?"
      class="min-h-64"
      required
    />
  </div>

  <div class="flex items-center justify-between rounded-lg border border-border bg-background px-3 py-2.5">
    <Label for="journal-memory" class="cursor-pointer">Save to Happy Memories Log</Label>
    <Switch id="journal-memory" bind:checked={service.formIsMemory} />
  </div>

  {#if service.formIsMemory}
    <div class="flex flex-col gap-2">
      <Label for="journal-excerpt">Happy Memory Excerpt</Label>
      <Input
        id="journal-excerpt"
        bind:value={service.formMemoryExcerpt}
        placeholder="Highlight the moment you want to keep..."
      />
    </div>
  {/if}
</FormSheet>
