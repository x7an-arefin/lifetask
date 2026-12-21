<script lang="ts">
  import Clock from '@lucide/svelte/icons/clock';
  import { Input } from '@shared/ui/input';
  import { cn } from '@shared/utils';

  let {
    value = $bindable(''),
    presets = [10, 15, 25, 45, 60, 90],
    min = 1,
    max = 10080,
    placeholder = '25',
    id,
    class: className = ''
  }: {
    value?: string | number;
    presets?: number[];
    min?: number;
    max?: number;
    placeholder?: string;
    id?: string;
    class?: string;
  } = $props();

  const numericValue = $derived(value === '' || value === null || value === undefined ? null : Number(value));

  /**
  - @author arefin
  - @description Toggles or assigns a preset duration while preserving numeric vs string binding
  */
  function selectPreset(minutes: number): void {
    if (typeof value === 'number') {
      value = minutes;
    } else {
      value = numericValue === minutes ? '' : String(minutes);
    }
  }
</script>

<div class={cn('flex flex-col gap-2', className)}>
  <Input
    {id}
    type="number"
    {min}
    {max}
    bind:value
    {placeholder}
  >
    {#snippet leading()}
      <Clock class="size-3.5" />
    {/snippet}
    {#snippet trailing()}
      <span class="text-xs font-medium">min</span>
    {/snippet}
  </Input>
  <div class="flex flex-wrap gap-1.5">
    {#each presets as preset (preset)}
      {@const active = numericValue === preset}
      <button
        type="button"
        onclick={() => selectPreset(preset)}
        class={cn(
          'rounded-md border px-2 py-1 text-[11px] font-medium transition-colors',
          active
            ? 'border-primary bg-primary/15 text-primary'
            : 'border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground'
        )}
      >
        {preset}m
      </button>
    {/each}
  </div>
</div>
