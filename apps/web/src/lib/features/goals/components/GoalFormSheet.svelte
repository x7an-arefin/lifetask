<script lang="ts">
  import FormSheet from '@shared/components/FormSheet.svelte';
  import SelectField from '@shared/components/SelectField.svelte';
  import SmartDatePicker from '@shared/components/SmartDatePicker.svelte';
  import { RichTextEditor } from '@shared/editor';
  import { SWATCH_COLORS, dotColor } from '@shared/formatters/colors';
  import { Input } from '@shared/ui/input';
  import { Label } from '@shared/ui/label';
  import * as ToggleGroup from '@shared/ui/toggle-group';
  import { getGoalsService } from '../data_access/goals.service.svelte';

  const service = getGoalsService();

  const areaOptions = $derived(
    service.areas.map((area) => ({
      value: area.id,
      label: area.name,
      dotClass: dotColor(area.color)
    }))
  );
</script>

<FormSheet
  bind:open={service.sheetOpen}
  title={service.editingId ? 'Configure Goal' : 'Create Goal'}
  description="Break down multi-step outcomes inside an Area of Life."
  submitLabel={service.editingId ? 'Save Goal' : 'Create Goal'}
  submitting={service.isSubmitting}
  onSubmit={(event) => service.submitForm(event)}
>
  <section class="space-y-4 rounded-xl border border-border/70 bg-background/50 p-4">
    <p class="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Outcome Definition</p>
    <div class="flex flex-col gap-2">
      <Label for="goal-area">Area of Life</Label>
      <SelectField
        id="goal-area"
        bind:value={service.formAreaId}
        options={areaOptions}
        searchable={areaOptions.length > 5}
        placeholder="Select an area"
      />
    </div>

    <div class="flex flex-col gap-2">
      <Label for="goal-title">Goal Title</Label>
      <Input id="goal-title" bind:value={service.formTitle} placeholder="e.g., Be more social, Launch v1" required />
    </div>

    <div class="flex flex-col gap-2">
      <Label for="goal-description">Project Brief</Label>
      <RichTextEditor
        id="goal-description"
        variant="compact"
        bind:value={service.formDescription}
        placeholder="Write milestones, definition of done, or notes..."
        minHeightClass="min-h-28"
      />
    </div>
  </section>

  <section class="space-y-4 rounded-xl border border-border/70 bg-background/50 p-4">
    <p class="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Target & Status</p>
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div class="flex flex-col gap-2">
        <Label for="goal-due">Due Date (Optional)</Label>
        <SmartDatePicker id="goal-due" bind:value={service.formDueDate} placeholder="Target date" />
      </div>
      <div class="flex flex-col gap-2">
        <Label for="goal-status">Status</Label>
        <ToggleGroup.Root
          type="single"
          value={service.formStatus}
          onValueChange={(next) => {
            if (next === 'active' || next === 'completed' || next === 'archived') {
              service.formStatus = next;
            }
          }}
          class="w-full"
        >
          <ToggleGroup.Item value="active" class="flex-1">Active</ToggleGroup.Item>
          <ToggleGroup.Item value="completed" class="flex-1">Done</ToggleGroup.Item>
          <ToggleGroup.Item value="archived" class="flex-1">Archived</ToggleGroup.Item>
        </ToggleGroup.Root>
      </div>
    </div>

    <div class="flex flex-col gap-2">
      <Label>Goal Color</Label>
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
  </section>
</FormSheet>
