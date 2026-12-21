<script lang="ts">
  import DurationPicker from '@shared/components/DurationPicker.svelte';
  import FormSheet from '@shared/components/FormSheet.svelte';
  import SelectField from '@shared/components/SelectField.svelte';
  import { SWATCH_COLORS } from '@shared/formatters/colors';
  import { formatMinutesToClock } from '@shared/formatters/date';
  import { Input } from '@shared/ui/input';
  import { Label } from '@shared/ui/label';
  import { getCalendarService } from '../data_access/calendar.service.svelte';

  const service = getCalendarService();

  const hourOptions = Array.from({ length: 24 }, (_, hour) => ({
    value: String(hour),
    label: formatMinutesToClock(hour * 60)
  }));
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
      <Label for="block-hour">Start Time</Label>
      <SelectField
        id="block-hour"
        value={String(service.formStartHour)}
        options={hourOptions}
        onValueChange={(next) => {
          service.formStartHour = Number(next);
        }}
      />
    </div>
    <div class="flex flex-col gap-2">
      <Label for="block-duration">Duration</Label>
      <DurationPicker
        id="block-duration"
        bind:value={service.formDuration}
        presets={[15, 30, 45, 60, 90, 120]}
      />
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
