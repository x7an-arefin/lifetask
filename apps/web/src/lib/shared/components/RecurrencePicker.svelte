<script lang="ts">
  import SelectField, { type SelectOption } from './SelectField.svelte';

  let {
    value = $bindable(''),
    id = 'task-repeat'
  }: {
    value?: string;
    id?: string;
  } = $props();

  const baseOptions: SelectOption[] = [
    { value: '', label: 'Does not repeat', description: 'One-time task' },
    { value: 'FREQ=DAILY', label: 'Daily', description: 'Every day on completion' },
    { value: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', label: 'Weekdays', description: 'Monday through Friday' },
    { value: 'FREQ=WEEKLY', label: 'Weekly', description: 'Every 7 days' },
    { value: 'FREQ=WEEKLY;INTERVAL=2', label: 'Every 2 weeks', description: 'Biweekly cadence' },
    { value: 'FREQ=MONTHLY', label: 'Monthly', description: 'Once per month' },
    { value: 'FREQ=YEARLY', label: 'Yearly', description: 'Annual reminder' }
  ];

  const options = $derived(
    value && !baseOptions.some((o) => o.value === value)
      ? [...baseOptions, { value, label: value, description: 'Custom recurrence rule' }]
      : baseOptions
  );
</script>

<SelectField {id} bind:value {options} placeholder="Does not repeat" aria-label="Repeat cadence" />
