<script lang="ts">
  import { Slider as SliderPrimitive } from 'bits-ui';
  import { cn } from '@shared/utils';

  let {
    id,
    value = $bindable(0),
    min = 0,
    max = 100,
    step = 1,
    disabled = false,
    onValueChange,
    onValueCommit,
    class: className = '',
    'aria-label': ariaLabel
  }: {
    id?: string;
    value?: number;
    min?: number;
    max?: number;
    step?: number;
    disabled?: boolean;
    onValueChange?: (value: number) => void;
    onValueCommit?: (value: number) => void;
    class?: string;
    'aria-label'?: string;
  } = $props();
</script>

<SliderPrimitive.Root
  {id}
  type="single"
  bind:value
  {min}
  {max}
  {step}
  {disabled}
  {onValueChange}
  {onValueCommit}
  aria-label={ariaLabel}
  class={cn('relative flex w-full touch-none select-none items-center py-2', className)}
>
  {#snippet children({ thumbItems })}
    <span class="relative h-2 w-full grow overflow-hidden rounded-full bg-muted">
      <SliderPrimitive.Range class="absolute h-full rounded-full bg-primary" />
    </span>
    {#each thumbItems as thumb (thumb.index)}
      <SliderPrimitive.Thumb
        index={thumb.index}
        class="block size-4 rounded-full border-2 border-primary bg-background shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
    {/each}
  {/snippet}
</SliderPrimitive.Root>
