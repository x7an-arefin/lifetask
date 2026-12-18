<script lang="ts">
  import FormSheet from '@shared/components/FormSheet.svelte';
  import { Input } from '@shared/ui/input';
  import { Textarea } from '@shared/ui/textarea';
  import { Label } from '@shared/ui/label';
  import { getTasksService } from '../data_access/tasks.service.svelte';

  const frequencies = ['Daily', 'Weekly', 'Monthly', 'Yearly'];
  const service = getTasksService();
</script>

<FormSheet
  bind:open={service.sheetOpen}
  title={service.editingId ? 'Edit Task' : 'Create Task'}
  description="Capture actionable work without rigid due-date guilt."
  submitLabel={service.editingId ? 'Save Task' : 'Create Task'}
  submitting={service.isSubmitting}
  onSubmit={(event) => service.submitForm(event)}
>
  <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
    <div class="flex flex-col gap-2">
      <Label for="task-area">Area of Life</Label>
      <select
        id="task-area"
        bind:value={service.formAreaId}
        class="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {#each service.areas as area (area.id)}
          <option value={area.id}>{area.name}</option>
        {/each}
      </select>
    </div>

    <div class="flex flex-col gap-2">
      <Label for="task-goal">Goal (Optional)</Label>
      <select
        id="task-goal"
        bind:value={service.formGoalId}
        class="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <option value="">No goal</option>
        {#each service.goals.filter((g) => g.areaId === service.formAreaId) as goal (goal.id)}
          <option value={goal.id}>{goal.title}</option>
        {/each}
      </select>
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
    <Label for="task-description">Description & Notes</Label>
    <Textarea
      id="task-description"
      bind:value={service.formDescription}
      placeholder="Markdown details, links, or context..."
    />
  </div>

  <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
    <div class="flex flex-col gap-2">
      <Label for="task-status">Section Status</Label>
      <select
        id="task-status"
        bind:value={service.formStatus}
        class="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <option value="now">Now</option>
        <option value="later">Later</option>
        <option value="next">Next</option>
        <option value="started">Started</option>
        <option value="waiting">Waiting</option>
      </select>
    </div>

    <div class="flex flex-col gap-2">
      <Label for="task-estimate">Estimate (min)</Label>
      <Input id="task-estimate" type="number" min="1" max="10080" bind:value={service.formEstimate} placeholder="25" />
    </div>

    <div class="flex flex-col gap-2">
      <Label for="task-priority">Priority (-100 to 100)</Label>
      <Input id="task-priority" type="number" min="-100" max="100" bind:value={service.formPriority} />
    </div>
  </div>

  <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
    <div class="flex flex-col gap-2">
      <Label for="task-motivation">Must / Should / Want</Label>
      <select
        id="task-motivation"
        bind:value={service.formMotivation}
        class="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <option value="">Unset</option>
        <option value="must">Must</option>
        <option value="should">Should</option>
        <option value="want">Want</option>
      </select>
    </div>

    <div class="flex flex-col gap-2">
      <Label for="task-quadrant">Eisenhower Quadrant</Label>
      <select
        id="task-quadrant"
        bind:value={service.formQuadrant}
        class="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <option value="">Unset</option>
        <option value="do_now">Do Now</option>
        <option value="delegate">Delegate</option>
        <option value="do_later">Do Later</option>
        <option value="avoid">Avoid</option>
      </select>
    </div>

    <div class="flex flex-col gap-2">
      <Label for="task-progress">Progress (%)</Label>
      <Input id="task-progress" type="number" min="0" max="100" bind:value={service.formProgress} />
    </div>
  </div>

  <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
    <div class="flex flex-col gap-2">
      <Label for="task-planned">Planned Date</Label>
      <Input id="task-planned" type="date" bind:value={service.formPlannedDate} />
    </div>
    <div class="flex flex-col gap-2">
      <Label for="task-defer">Defer Until Date</Label>
      <Input id="task-defer" type="date" bind:value={service.formScheduledDate} />
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <Label for="task-repeat">Repeat</Label>
    <select id="task-repeat" bind:value={service.formRecurrence} class="h-10 rounded-lg border border-input bg-background px-3 text-sm">
      <option value="">Does not repeat</option>
      {#each frequencies as frequency}
        <option value={'FREQ=' + frequency.toUpperCase()}>{frequency}</option>
      {/each}
      {#if service.formRecurrence && !frequencies.some(f => 'FREQ=' + f.toUpperCase() === service.formRecurrence)}
        <option value={service.formRecurrence}>{service.formRecurrence}</option>
      {/if}
    </select>
    {#if service.formRecurrence}
      <p class="text-xs text-muted-foreground">Completing this task schedules the next one based on the deferred date, planned date, or today, in that order.</p>
    {/if}
  </div>
</FormSheet>
