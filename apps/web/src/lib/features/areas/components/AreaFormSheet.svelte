<script lang="ts">
  import FormSheet from '@shared/components/FormSheet.svelte';
  import SelectField from '@shared/components/SelectField.svelte';
  import { RichTextEditor } from '@shared/editor';
  import { SWATCH_COLORS } from '@shared/formatters/colors';
  import { Input } from '@shared/ui/input';
  import { Label } from '@shared/ui/label';
  import { Switch } from '@shared/ui/switch';
  import { WORKFLOW_OPTIONS } from '../data_access/areas.model';
  import { getAreasService } from '../data_access/areas.service.svelte';

  const service = getAreasService();

  const workflowOptions = WORKFLOW_OPTIONS.map((option) => ({
    value: option.value,
    label: option.label,
    description: option.description
  }));
</script>

<FormSheet
  bind:open={service.sheetOpen}
  title={service.editingId ? 'Edit Area of Life' : 'Create Area of Life'}
  description="Keep distinct life domains separated with independent workflows and WIP guardrails."
  submitLabel={service.editingId ? 'Save Changes' : 'Create Area'}
  submitting={service.isSubmitting}
  onSubmit={(event) => service.submitForm(event)}
>
  <div class="flex flex-col gap-2">
    <Label for="area-name">Area Name</Label>
    <Input id="area-name" bind:value={service.formName} placeholder="e.g., Personal Life, Work, Education" required />
  </div>

  <div class="flex flex-col gap-2">
    <Label for="area-description">Description</Label>
    <RichTextEditor
      id="area-description"
      variant="compact"
      bind:value={service.formDescription}
      placeholder="What commitments and focus rituals belong in this workspace?"
      minHeightClass="min-h-24"
    />
  </div>

  <div class="flex flex-col gap-2">
    <Label>Accent Color</Label>
    <div class="flex flex-wrap gap-2">
      {#each SWATCH_COLORS as swatch}
        <button
          type="button"
          onclick={() => (service.formColor = swatch.id)}
          class="flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors {service.formColor === swatch.id
            ? 'border-primary bg-primary/15 text-foreground'
            : 'border-border bg-background text-muted-foreground hover:bg-accent'}"
        >
          <span class="size-2.5 rounded-full {swatch.dotClass}"></span>
          {swatch.label}
        </button>
      {/each}
    </div>
  </div>

  <div class="flex flex-col gap-2">
    <Label for="area-workflow">Prioritization Workflow</Label>
    <SelectField
      id="area-workflow"
      bind:value={service.formWorkflow}
      options={workflowOptions}
      placeholder="Select workflow"
    />
  </div>

  <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
    <div class="flex flex-col gap-2">
      <Label for="area-wip">WIP Limit (Optional)</Label>
      <Input id="area-wip" type="number" min="0" max="500" bind:value={service.formWipLimit} placeholder="e.g., 5" />
    </div>
    <div class="flex items-center justify-between rounded-lg border border-border bg-background px-3 py-2">
      <Label for="area-badge" class="cursor-pointer">Show Badge Count</Label>
      <Switch id="area-badge" bind:checked={service.formShowBadgeCount} />
    </div>
  </div>
</FormSheet>
