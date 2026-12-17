<script lang="ts">
  import FormSheet from '@shared/components/FormSheet.svelte';
  import { Input } from '@shared/ui/input';
  import { Textarea } from '@shared/ui/textarea';
  import { Label } from '@shared/ui/label';
  import { SWATCH_COLORS } from '@shared/formatters/colors';
  import { getHabitsService } from '../data_access/habits.service.svelte';

  const service = getHabitsService();
</script>

<FormSheet
  bind:open={service.sheetOpen}
  title={service.editingId ? 'Configure Habit' : 'Create Habit'}
  description="Build daily or weekly routines with visual streaks and optional calendar blocking."
  submitLabel={service.editingId ? 'Save Habit' : 'Create Habit'}
  submitting={service.isSubmitting}
  onSubmit={(event) => service.submitForm(event)}
>
  <div class="flex flex-col gap-2">
    <Label for="habit-name">Habit Name</Label>
    <Input id="habit-name" bind:value={service.formName} placeholder="e.g., Wake up early, Track mood" required />
  </div>

  <div class="flex flex-col gap-2">
    <Label for="habit-desc">Notes (Optional)</Label>
    <Textarea id="habit-desc" bind:value={service.formDescription} placeholder="Cue, routine, or reward..." />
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

  <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
    <div class="flex flex-col gap-2">
      <Label for="habit-period">Period</Label>
      <select
        id="habit-period"
        bind:value={service.formPeriod}
        class="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <option value="daily">Daily</option>
        <option value="weekly">Weekly</option>
      </select>
    </div>

    <div class="flex flex-col gap-2">
      <Label for="habit-mode">Allow to Track</Label>
      <select
        id="habit-mode"
        bind:value={service.formTrackingMode}
        class="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <option value="once">Once per period</option>
        <option value="many_times">Many times</option>
      </select>
    </div>
  </div>

  <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
    <div class="flex flex-col gap-2">
      <Label for="habit-target">Target Goal Count</Label>
      <Input id="habit-target" type="number" min="1" max="1000" bind:value={service.formTargetCount} />
    </div>

    <div class="flex flex-col gap-2">
      <Label for="habit-polarity">Polarity</Label>
      <select
        id="habit-polarity"
        bind:value={service.formPolarity}
        class="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <option value="positive">Positive habit to build</option>
        <option value="negative">Bad habit to reduce</option>
      </select>
    </div>
  </div>

  <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
    <div class="flex flex-col gap-2">
      <Label for="habit-time">At Time (HH:MM)</Label>
      <Input id="habit-time" type="time" bind:value={service.formScheduledTime} />
    </div>
    <div class="flex flex-col gap-2">
      <Label for="habit-duration">Time Needed (minutes)</Label>
      <Input id="habit-duration" type="number" min="1" max="480" bind:value={service.formTimeNeeded} placeholder="15" />
    </div>
  </div>
</FormSheet>
