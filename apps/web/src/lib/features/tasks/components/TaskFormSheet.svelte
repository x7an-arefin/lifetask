<script lang="ts">
  import DurationPicker from '@shared/components/DurationPicker.svelte';
  import FormSheet from '@shared/components/FormSheet.svelte';
  import PrioritySlider from '@shared/components/PrioritySlider.svelte';
  import RecurrencePicker from '@shared/components/RecurrencePicker.svelte';
  import SelectField from '@shared/components/SelectField.svelte';
  import SmartDatePicker from '@shared/components/SmartDatePicker.svelte';
  import { RichTextEditor } from '@shared/editor';
  import { dotColor } from '@shared/formatters/colors';
  import { Input } from '@shared/ui/input';
  import { Label } from '@shared/ui/label';
  import { Slider } from '@shared/ui/slider';
  import { getTasksService } from '../data_access/tasks.service.svelte';

  const service = getTasksService();

  const statusOptions = [
    { value: 'now', label: 'Now', description: 'Active commitments for today' },
    { value: 'later', label: 'Later', description: 'Backlog kept calmly out of sight' },
    { value: 'next', label: 'Next', description: 'Queued on Kanban next up' },
    { value: 'started', label: 'Started', description: 'Currently in progress' },
    { value: 'waiting', label: 'Waiting', description: 'Blocked on someone or an external event' }
  ];

  const motivationOptions = [
    { value: '', label: 'Unset' },
    { value: 'must', label: 'Must', description: 'Non-negotiable priority' },
    { value: 'should', label: 'Should', description: 'High leverage if completed' },
    { value: 'want', label: 'Want', description: 'Optional / creative exploration' }
  ];

  const quadrantOptions = [
    { value: '', label: 'Unset' },
    { value: 'do_now', label: 'Do Now', description: 'Important & Urgent' },
    { value: 'delegate', label: 'Delegate', description: 'Urgent, lower long-term weight' },
    { value: 'do_later', label: 'Do Later', description: 'Important, not urgent' },
    { value: 'avoid', label: 'Avoid / Eliminate', description: 'Low priority noise' }
  ];

  const areaOptions = $derived(
    service.areas.map((area) => ({
      value: area.id,
      label: area.name,
      dotClass: dotColor(area.color)
    }))
  );

  const goalOptions = $derived([
    { value: '', label: 'No goal' },
    ...service.goals
      .filter((goal) => goal.areaId === service.formAreaId)
      .map((goal) => ({ value: goal.id, label: goal.title }))
  ]);
</script>

<FormSheet
  bind:open={service.sheetOpen}
  title={service.editingId ? 'Edit Task' : 'Create Task'}
  description="Capture actionable work without rigid due-date guilt."
  submitLabel={service.editingId ? 'Save Task' : 'Create Task'}
  submitting={service.isSubmitting}
  onSubmit={(event) => service.submitForm(event)}
>
  <section class="space-y-4 rounded-xl border border-border/70 bg-background/50 p-4">
    <p class="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Core Details</p>
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div class="flex flex-col gap-2">
        <Label for="task-area">Area of Life</Label>
        <SelectField
          id="task-area"
          bind:value={service.formAreaId}
          options={areaOptions}
          searchable={areaOptions.length > 5}
          placeholder="Select an area"
        />
      </div>

      <div class="flex flex-col gap-2">
        <Label for="task-goal">Goal (Optional)</Label>
        <SelectField
          id="task-goal"
          bind:value={service.formGoalId}
          options={goalOptions}
          searchable={goalOptions.length > 6}
          placeholder="No goal"
        />
      </div>
    </div>

    <div class="flex flex-col gap-2">
      <Label for="task-title">Task Title</Label>
      <Input
        id="task-title"
        bind:value={service.formTitle}
        placeholder="e.g., Draft architecture RFC for local sync"
        required
      />
    </div>

    <div class="flex flex-col gap-2">
      <Label for="task-description">Description & Checklist Notes</Label>
      <RichTextEditor
        id="task-description"
        variant="compact"
        bind:value={service.formDescription}
        placeholder="Write Markdown notes, checklists, or paste reference URLs..."
        minHeightClass="min-h-32"
      />
    </div>
  </section>

  <section class="space-y-4 rounded-xl border border-border/70 bg-background/50 p-4">
    <p class="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Workflow & Focus Effort</p>
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div class="flex flex-col gap-2">
        <Label for="task-status">Section Status</Label>
        <SelectField id="task-status" bind:value={service.formStatus} options={statusOptions} />
      </div>

      <div class="flex flex-col gap-2">
        <Label for="task-estimate">Time Estimate</Label>
        <DurationPicker id="task-estimate" bind:value={service.formEstimate} />
      </div>
    </div>

    <div class="flex flex-col gap-2">
      <Label for="task-priority">Priority Weight</Label>
      <PrioritySlider id="task-priority" bind:value={service.formPriority} />
    </div>

    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div class="flex flex-col gap-2">
        <Label for="task-motivation">Must / Should / Want</Label>
        <SelectField id="task-motivation" bind:value={service.formMotivation} options={motivationOptions} />
      </div>

      <div class="flex flex-col gap-2">
        <Label for="task-quadrant">Eisenhower Quadrant</Label>
        <SelectField id="task-quadrant" bind:value={service.formQuadrant} options={quadrantOptions} />
      </div>
    </div>

    <div class="flex flex-col gap-2">
      <div class="flex items-center justify-between">
        <Label for="task-progress">Progress</Label>
        <span class="text-xs font-semibold tabular-nums text-muted-foreground">{service.formProgress}%</span>
      </div>
      <Slider id="task-progress" bind:value={service.formProgress} min={0} max={100} step={5} />
    </div>
  </section>

  <section class="space-y-4 rounded-xl border border-border/70 bg-background/50 p-4">
    <p class="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Schedule & Repetition</p>
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div class="flex flex-col gap-2">
        <Label for="task-planned">Planned Date</Label>
        <SmartDatePicker id="task-planned" bind:value={service.formPlannedDate} placeholder="Pick planned date" />
      </div>
      <div class="flex flex-col gap-2">
        <Label for="task-defer">Defer Until Date</Label>
        <SmartDatePicker id="task-defer" bind:value={service.formScheduledDate} placeholder="Pick start date" />
      </div>
    </div>

    <div class="flex flex-col gap-2">
      <Label for="task-repeat">Repeat</Label>
      <RecurrencePicker id="task-repeat" bind:value={service.formRecurrence} />
      {#if service.formRecurrence}
        <p class="text-xs text-muted-foreground">
          Completing this task schedules the next one based on the deferred date, planned date, or today, in that order.
        </p>
      {/if}
    </div>
  </section>
</FormSheet>
