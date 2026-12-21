<script lang="ts">
  import FormSheet from '@shared/components/FormSheet.svelte';
  import { RichTextEditor } from '@shared/editor';
  import { Input } from '@shared/ui/input';
  import { Label } from '@shared/ui/label';
  import { getJournalService } from '../data_access/journal.service.svelte';

  const service = getJournalService();
</script>

<FormSheet
  bind:open={service.templateSheetOpen}
  title={service.editingTemplate ? 'Edit Reflection Template' : 'Create Reflection Template'}
  description="Define reusable Markdown reflection prompts that pre-populate new journal entries."
  submitLabel={service.editingTemplate ? 'Save Template' : 'Create Template'}
  submitting={service.isSubmitting}
  onSubmit={(event) => service.createTemplate(event)}
>
  <div class="flex flex-col gap-4 rounded-xl border border-border/70 bg-background/50 p-4">
    <div class="flex flex-col gap-2">
      <Label for="tpl-name">Template Name</Label>
      <Input
        id="tpl-name"
        bind:value={service.newTemplateName}
        placeholder="e.g., Evening Shutdown, Weekly Review"
        required
      />
    </div>

    <div class="flex flex-col gap-2">
      <Label for="tpl-prompt">Reflection Prompts</Label>
      <RichTextEditor
        id="tpl-prompt"
        variant="full"
        serif={true}
        bind:value={service.newTemplatePrompt}
        placeholder="Write guided prompts, headings, or reflective questions..."
        minHeightClass="min-h-60"
      />
    </div>
  </div>
</FormSheet>
