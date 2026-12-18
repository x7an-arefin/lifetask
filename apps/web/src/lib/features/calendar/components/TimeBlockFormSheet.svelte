<script lang="ts">
  import FormSheet from '@shared/components/FormSheet.svelte';
  import { Input } from '@shared/ui/input';
  import { Label } from '@shared/ui/label';
  import { SWATCH_COLORS } from '@shared/formatters/colors';
  import { getCalendarService } from '../data_access/calendar.service.svelte';

  const service = getCalendarService();
</script>

<FormSheet
  bind:open={service.sheetOpen}
  title="Schedule Time Block"
  description="Reserve focused time on your daily timeline."
  submitLabel={service.editing ? 'Save Time Block' : 'Add Time Block'}
  submitting={service.isSubmitting}
  onSubmit={(event) => service.submitForm(event)}
>
  <div class="flex flex-col gap-2">
    <Label for="block-title">Title</Label>
    <Input id="block-title" bind:value={service.formTitle} placeholder="e.g., Deep work: API migration" required />
  </div>

  <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
    <div class="flex flex-col gap-2">
      <Label for="block-hour">Start Hour (0-23)</Label>
      <Input id="block-hour" type="number" min="0" max="23" bind:value={service.formStartHour} />
    </div>
    <div class="flex flex-col gap-2">
      <Label for="block-duration">Duration (minutes)</Label>
      <Input id="block-duration" type="number" min="5" max="720" bind:value={service.formDuration} />
    </div>
  </div>

  <div class="flex flex-col gap-2">
    <Label>Block Color</Label>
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
</FormSheet>
