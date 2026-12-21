<script lang="ts">
  import DurationPicker from '@shared/components/DurationPicker.svelte';
  import FormSheet from '@shared/components/FormSheet.svelte';
  import SelectField from '@shared/components/SelectField.svelte';
  import { RichTextEditor } from '@shared/editor';
  import { SWATCH_COLORS } from '@shared/formatters/colors';
  import { Input } from '@shared/ui/input';
  import { Label } from '@shared/ui/label';
  import * as ToggleGroup from '@shared/ui/toggle-group';
  import { getHabitsService } from '../data_access/habits.service.svelte';

  const service = getHabitsService();

  const weekdayList = [
    { key: 'mon', label: 'M' },
    { key: 'tue', label: 'T' },
    { key: 'wed', label: 'W' },
    { key: 'thu', label: 'T' },
    { key: 'fri', label: 'F' },
    { key: 'sat', label: 'S' },
    { key: 'sun', label: 'S' }
  ];

  const groupOptions = $derived([
    { value: '', label: 'OTHER / Ungrouped' },
    ...service.groups
      .filter((group): group is { id: string; name: string; habits: typeof group.habits } => Boolean(group.id))
      .map((group) => ({ value: group.id, label: group.name }))
  ]);

  const activeDays = $derived(
    new Set(
      service.formDaysOfWeek
        .split(',')
        .map((day) => day.trim().toLowerCase())
        .filter(Boolean)
    )
  );

  /**
  - @author arefin
  - @description Toggles an active weekday key inside the habit's scheduled cadence string
  */
  function toggleWeekday(dayKey: string): void {
    const next = new Set(activeDays);
    if (next.has(dayKey) && next.size > 1) {
      next.delete(dayKey);
    } else {
      next.add(dayKey);
    }
    service.formDaysOfWeek = weekdayList
      .map((item) => item.key)
      .filter((key) => next.has(key))
      .join(',');
  }
</script>

<FormSheet
  bind:open={service.sheetOpen}
  title={service.editingId ? 'Configure Habit' : 'Create Habit'}
  description="Build daily or weekly routines with visual streaks and optional calendar blocking."
  submitLabel={service.editingId ? 'Save Habit' : 'Create Habit'}
  submitting={service.isSubmitting}
  onSubmit={(event) => service.submitForm(event)}
>
  <section class="space-y-4 rounded-xl border border-border/70 bg-background/50 p-4">
    <p class="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Habit Identity</p>
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div class="flex flex-col gap-2">
        <Label for="habit-name">Habit Name</Label>
        <Input id="habit-name" bind:value={service.formName} placeholder="e.g., Wake up early, Track mood" required />
      </div>

      <div class="flex flex-col gap-2">
        <Label for="habit-group">Habit Group</Label>
        <SelectField id="habit-group" bind:value={service.formGroupId} options={groupOptions} />
      </div>
    </div>

    <div class="flex flex-col gap-2">
      <Label for="habit-desc">Notes (Optional)</Label>
      <RichTextEditor
        id="habit-desc"
        variant="compact"
        bind:value={service.formDescription}
        placeholder="Cue, routine, or reward..."
        minHeightClass="min-h-24"
      />
    </div>

    <div class="flex flex-col gap-2">
      <Label>Pick Color</Label>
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

  <section class="space-y-4 rounded-xl border border-border/70 bg-background/50 p-4">
    <p class="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Cadence & Tracking Rules</p>
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div class="flex flex-col gap-2">
        <Label for="habit-period">Period</Label>
        <ToggleGroup.Root
          type="single"
          value={service.formPeriod}
          onValueChange={(next) => {
            if (next === 'daily' || next === 'weekly') service.formPeriod = next;
          }}
          class="w-full"
        >
          <ToggleGroup.Item value="daily" class="flex-1">Daily</ToggleGroup.Item>
          <ToggleGroup.Item value="weekly" class="flex-1">Weekly</ToggleGroup.Item>
        </ToggleGroup.Root>
      </div>

      <div class="flex flex-col gap-2">
        <Label for="habit-mode">Allow to Track</Label>
        <ToggleGroup.Root
          type="single"
          value={service.formTrackingMode}
          onValueChange={(next) => {
            if (next === 'once' || next === 'many_times') service.formTrackingMode = next;
          }}
          class="w-full"
        >
          <ToggleGroup.Item value="once" class="flex-1">Once</ToggleGroup.Item>
          <ToggleGroup.Item value="many_times" class="flex-1">Many Times</ToggleGroup.Item>
        </ToggleGroup.Root>
      </div>
    </div>

    <div class="flex flex-col gap-2">
      <Label>Scheduled Days</Label>
      <div class="grid grid-cols-7 gap-1.5">
        {#each weekdayList as day (day.key)}
          {@const active = activeDays.has(day.key)}
          <button
            type="button"
            onclick={() => toggleWeekday(day.key)}
            class="h-9 rounded-lg border text-xs font-semibold uppercase transition-colors {active
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border bg-background text-muted-foreground hover:bg-accent'}"
          >
            {day.label}
          </button>
        {/each}
      </div>
    </div>

    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div class="flex flex-col gap-2">
        <Label for="habit-target">Target Goal Count</Label>
        <Input id="habit-target" type="number" min="1" max="1000" bind:value={service.formTargetCount} />
      </div>

      <div class="flex flex-col gap-2">
        <Label for="habit-polarity">Polarity</Label>
        <ToggleGroup.Root
          type="single"
          value={service.formPolarity}
          onValueChange={(next) => {
            if (next === 'positive' || next === 'negative') service.formPolarity = next;
          }}
          class="w-full"
        >
          <ToggleGroup.Item value="positive" class="flex-1">Build</ToggleGroup.Item>
          <ToggleGroup.Item value="negative" class="flex-1">Reduce</ToggleGroup.Item>
        </ToggleGroup.Root>
      </div>
    </div>

    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div class="flex flex-col gap-2">
        <Label for="habit-time">At Time (HH:MM)</Label>
        <Input id="habit-time" type="time" bind:value={service.formScheduledTime} />
      </div>
      <div class="flex flex-col gap-2">
        <Label for="habit-duration">Time Needed</Label>
        <DurationPicker id="habit-duration" bind:value={service.formTimeNeeded} presets={[5, 10, 15, 25, 45, 60]} />
      </div>
    </div>
  </section>
</FormSheet>
