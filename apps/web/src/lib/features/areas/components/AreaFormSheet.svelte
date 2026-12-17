<script lang="ts">
  import FormSheet from '@shared/components/FormSheet.svelte';
  import { Input } from '@shared/ui/input';
  import { Textarea } from '@shared/ui/textarea';
  import { Label } from '@shared/ui/label';
  import { Switch } from '@shared/ui/switch';
  import { SWATCH_COLORS } from '@shared/formatters/colors';
  import { WORKFLOW_OPTIONS } from '../data_access/areas.model';
  import { getAreasService } from '../data_access/areas.service.svelte';

  const service = getAreasService();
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
    <Textarea id="area-description" bind:value={service.formDescription} placeholder="What belongs in this workspace?" />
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
    <select
      id="area-workflow"
      bind:value={service.formWorkflow}
      class="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {#each WORKFLOW_OPTIONS as option}
        <option value={option.value}>{option.label}</option>
      {/each}
    </select>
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
