<script lang="ts">
  import FormSheet from '@shared/components/FormSheet.svelte';
  import SelectField from '@shared/components/SelectField.svelte';
  import SmartDatePicker from '@shared/components/SmartDatePicker.svelte';
  import { RichTextEditor } from '@shared/editor';
  import { Input } from '@shared/ui/input';
  import { Label } from '@shared/ui/label';
  import { Switch } from '@shared/ui/switch';
  import { getJournalService } from '../data_access/journal.service.svelte';

  const service = getJournalService();
  let selectedTemplateId = $state('');

  const templateOptions = $derived([
    { value: '', label: 'Apply a template prompt...' },
    ...service.templates.map((tpl) => ({ value: tpl.id, label: tpl.name }))
  ]);

  /**
  - @author arefin
  - @description Applies a chosen reflection template prompt into the journal entry editor
  */
  function applyTemplate(templateId: string): void {
    selectedTemplateId = templateId;
    const match = service.templates.find((item) => item.id === templateId);
    if (!match) return;
    if (!service.formContent.trim()) {
      service.formContent = match.content;
    } else {
      service.formContent = `${service.formContent.trimEnd()}\n\n${match.content}`;
    }
    selectedTemplateId = '';
  }
</script>

<FormSheet
  bind:open={service.sheetOpen}
  title={service.editingId ? 'Edit Journal Entry' : 'New Journal Entry'}
  description="Reflection synchronized with your daily mood."
  submitLabel={service.editingId ? 'Save Entry' : 'Save Reflection'}
  submitting={service.isSubmitting}
  onSubmit={(event) => service.submitForm(event)}
>
  <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
    <div class="flex flex-col gap-2">
      <Label for="journal-date">Entry Date</Label>
      <SmartDatePicker id="journal-date" bind:value={service.formDate} allowClear={false} />
    </div>
    <div class="flex flex-col gap-2">
      <Label for="journal-title">Title (Optional)</Label>
      <Input id="journal-title" bind:value={service.formTitle} placeholder="A quiet Thursday..." />
    </div>
  </div>

  {#if service.templates.length > 0}
    <div class="flex flex-col gap-2">
      <Label for="journal-template-picker">Guided Template</Label>
      <SelectField
        id="journal-template-picker"
        value={selectedTemplateId}
        options={templateOptions}
        placeholder="Apply a template prompt..."
        onValueChange={applyTemplate}
      />
    </div>
  {/if}

  <div class="flex flex-col gap-2">
    <Label for="journal-content">Reflection</Label>
    <RichTextEditor
      id="journal-content"
      variant="full"
      serif={true}
      bind:value={service.formContent}
      placeholder="What are you grateful for today? What felt meaningful?"
      minHeightClass="min-h-64"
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
