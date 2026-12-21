<script lang="ts">
  import FormSheet from '@shared/components/FormSheet.svelte';
  import { SWATCH_COLORS } from '@shared/formatters/colors';
  import { Input } from '@shared/ui/input';
  import { Label } from '@shared/ui/label';
  import { getHabitsService } from '../data_access/habits.service.svelte';

  const service = getHabitsService();
</script>

<FormSheet
  bind:open={service.groupSheetOpen}
  title={service.editingGroupId ? 'Edit Habit Group' : 'Create Habit Group'}
  description="Cluster related habits inside collapsible sections on your habit matrix."
  submitLabel={service.editingGroupId ? 'Save Group' : 'Create Group'}
  submitting={service.isSubmittingGroup}
  onSubmit={(event) => service.createGroup(event)}
>
  <div class="flex flex-col gap-4 rounded-xl border border-border/70 bg-background/50 p-4">
    <div class="flex flex-col gap-2">
      <Label for="habit-group-name">Group Name</Label>
      <Input
        id="habit-group-name"
        bind:value={service.newGroupName}
        placeholder="e.g., Morning Ritual, Evening Shutdown"
        required
      />
    </div>

    <div class="flex flex-col gap-2">
      <Label>Accent Color</Label>
      <div class="flex flex-wrap gap-2">
        {#each SWATCH_COLORS as swatch}
          <button
            type="button"
            onclick={() => (service.formGroupColor = swatch.id)}
            class="flex min-h-9 items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors {service.formGroupColor === swatch.id
              ? 'border-primary bg-primary/15 text-foreground'
              : 'border-border bg-background text-muted-foreground hover:bg-accent'}"
          >
            <span class="size-2.5 rounded-full {swatch.dotClass}"></span>
            {swatch.label}
          </button>
        {/each}
      </div>
    </div>
  </div>
</FormSheet>
