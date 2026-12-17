<script lang="ts">
  import FormSheet from '@shared/components/FormSheet.svelte';
  import { Input } from '@shared/ui/input';
  import { Textarea } from '@shared/ui/textarea';
  import { Label } from '@shared/ui/label';
  import { SWATCH_COLORS } from '@shared/formatters/colors';
  import { getPeopleService } from '../data_access/people.service.svelte';

  const service = getPeopleService();
  const cadenceChips = ['Every week', 'Every 2 weeks', 'Every month', 'Every 3 months'];
</script>

<FormSheet
  bind:open={service.sheetOpen}
  title={service.editingId ? 'Edit Relationship' : 'Add Person'}
  description="Track reconnect cadences, birthdays, custom fields, and shared memories."
  submitLabel={service.editingId ? 'Save Person' : 'Add Person'}
  submitting={service.isSubmitting}
  onSubmit={(event) => service.submitForm(event)}
>
  <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
    <div class="flex flex-col gap-2">
      <Label for="person-first">First Name</Label>
      <Input id="person-first" bind:value={service.formFirstName} placeholder="Maya" required />
    </div>
    <div class="flex flex-col gap-2">
      <Label for="person-last">Last Name / Label</Label>
      <Input id="person-last" bind:value={service.formLastName} placeholder="Lin (Sister)" />
    </div>
  </div>

  <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
    <div class="flex flex-col gap-2">
      <Label for="person-category">Category</Label>
      <select
        id="person-category"
        bind:value={service.formCategory}
        class="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <option value="family">Family</option>
        <option value="close_friends">Close friends</option>
        <option value="friend">Casual friends</option>
        <option value="colleague">Colleagues</option>
      </select>
    </div>

    <div class="flex flex-col gap-2">
      <Label for="person-intention">Relationship Intention</Label>
      <select
        id="person-intention"
        bind:value={service.formIntention}
        class="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <option value="want_to_improve">Want to improve</option>
        <option value="stay_in_touch">Stay in touch</option>
        <option value="okay_as_is">Okay as it is</option>
      </select>
    </div>
  </div>

  <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
    <div class="flex flex-col gap-2">
      <Label for="person-cadence">How Often to Reconnect?</Label>
      <Input
        id="person-cadence"
        bind:value={service.formCadence}
        placeholder="e.g., Every week, Every 3 months"
      />
      <div class="flex flex-wrap gap-1.5">
        {#each cadenceChips as chip}
          <button
            type="button"
            onclick={() => (service.formCadence = chip)}
            class="rounded-full border border-border bg-background px-2.5 py-0.5 text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            {chip}
          </button>
        {/each}
      </div>
    </div>
    <div class="flex flex-col gap-2">
      <Label for="person-birthday">Birthday</Label>
      <Input id="person-birthday" type="date" bind:value={service.formBirthday} />
    </div>
  </div>

  <div class="flex flex-col gap-2">
    <Label>Avatar Color</Label>
    <div class="flex flex-wrap gap-2">
      {#each SWATCH_COLORS as swatch}
        <button
          type="button"
          onclick={() => (service.formAvatarColor = swatch.id)}
          class="flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors {service.formAvatarColor === swatch.id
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
    <Label for="person-fields">Custom Fields (one "Key: Value" per line)</Label>
    <Textarea
      id="person-fields"
      bind:value={service.formCustomFieldsText}
      placeholder="Coffee Order: Oat cortado&#10;Gift Idea: Ceramic pour-over"
    />
  </div>
</FormSheet>
