<script lang="ts">
  import FormSheet from '@shared/components/FormSheet.svelte';
  import KeyValueEditor from '@shared/components/KeyValueEditor.svelte';
  import SelectField from '@shared/components/SelectField.svelte';
  import SmartDatePicker from '@shared/components/SmartDatePicker.svelte';
  import { SWATCH_COLORS } from '@shared/formatters/colors';
  import { Input } from '@shared/ui/input';
  import { Label } from '@shared/ui/label';
  import { getPeopleService } from '../data_access/people.service.svelte';

  const service = getPeopleService();
  const cadenceChips = ['Every week', 'Every 2 weeks', 'Every month', 'Every 3 months'];

  const categoryOptions = [
    { value: 'family', label: 'Family', description: 'Close relatives and household' },
    { value: 'close_friends', label: 'Close friends', description: 'Inner circle friends' },
    { value: 'friend', label: 'Casual friends', description: 'Social and community ties' },
    { value: 'colleague', label: 'Colleagues', description: 'Peers, mentors, and teammates' }
  ];

  const intentionOptions = [
    { value: 'want_to_improve', label: 'Want to improve', description: 'Invest extra outreach here' },
    { value: 'stay_in_touch', label: 'Stay in touch', description: 'Keep regular warm cadence' },
    { value: 'okay_as_is', label: 'Okay as it is', description: 'Lightweight low-pressure check-ins' }
  ];
</script>

<FormSheet
  bind:open={service.sheetOpen}
  title={service.editingId ? 'Edit Relationship' : 'Add Person'}
  description="Track reconnect cadences, birthdays, structured details, and shared memories."
  submitLabel={service.editingId ? 'Save Person' : 'Add Person'}
  submitting={service.isSubmitting}
  onSubmit={(event) => service.submitForm(event)}
>
  <section class="space-y-4 rounded-xl border border-border/70 bg-background/50 p-4">
    <p class="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Identity & Circle</p>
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
        <SelectField id="person-category" bind:value={service.formCategory} options={categoryOptions} />
      </div>

      <div class="flex flex-col gap-2">
        <Label for="person-intention">Relationship Intention</Label>
        <SelectField id="person-intention" bind:value={service.formIntention} options={intentionOptions} />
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
  </section>

  <section class="space-y-4 rounded-xl border border-border/70 bg-background/50 p-4">
    <p class="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Cadence & Notes</p>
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
        <SmartDatePicker id="person-birthday" bind:value={service.formBirthday} placeholder="Pick birthday" />
      </div>
    </div>

    <div class="flex flex-col gap-2">
      <Label for="person-fields">Custom Details</Label>
      <KeyValueEditor id="person-fields" bind:value={service.formCustomFieldsText} />
    </div>
  </section>
</FormSheet>
