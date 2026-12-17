<script lang="ts">
  import FormSheet from '@shared/components/FormSheet.svelte';
  import { Input } from '@shared/ui/input';
  import { Textarea } from '@shared/ui/textarea';
  import { Label } from '@shared/ui/label';
  import { SWATCH_COLORS } from '@shared/formatters/colors';
  import { getGoalsService } from '../data_access/goals.service.svelte';

  const service = getGoalsService();
</script>

<FormSheet
  bind:open={service.sheetOpen}
  title={service.editingId ? 'Configure Goal' : 'Create Goal'}
  description="Break down multi-step outcomes inside an Area of Life."
  submitLabel={service.editingId ? 'Save Goal' : 'Create Goal'}
  submitting={service.isSubmitting}
  onSubmit={(event) => service.submitForm(event)}
>
  <div class="flex flex-col gap-2">
    <Label for="goal-area">Area of Life</Label>
    <select
      id="goal-area"
      bind:value={service.formAreaId}
      class="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {#each service.areas as area (area.id)}
        <option value={area.id}>{area.name}</option>
      {/each}
    </select>
  </div>

  <div class="flex flex-col gap-2">
    <Label for="goal-title">Goal Title</Label>
    <Input id="goal-title" bind:value={service.formTitle} placeholder="e.g., Be more social, Launch v1" required />
  </div>

  <div class="flex flex-col gap-2">
    <Label for="goal-description">Project Brief</Label>
    <Textarea
      id="goal-description"
      bind:value={service.formDescription}
      placeholder="Write something beautiful to describe or break down your goal..."
    />
  </div>

  <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
    <div class="flex flex-col gap-2">
      <Label for="goal-due">Due Date (Optional)</Label>
      <Input id="goal-due" type="date" bind:value={service.formDueDate} />
    </div>
    <div class="flex flex-col gap-2">
      <Label for="goal-status">Status</Label>
      <select
        id="goal-status"
        bind:value={service.formStatus}
        class="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <option value="active">Active</option>
        <option value="completed">Completed</option>
        <option value="archived">Archived</option>
      </select>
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
</FormSheet>
