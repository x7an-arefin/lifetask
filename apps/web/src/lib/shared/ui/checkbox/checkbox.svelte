<script lang="ts">
  import { Checkbox as CheckboxPrimitive } from 'bits-ui';
  import Check from '@lucide/svelte/icons/check';
  import Minus from '@lucide/svelte/icons/minus';
  import { cn } from '@shared/utils';

  let {
    checked = $bindable(false),
    indeterminate = $bindable(false),
    disabled = false,
    required = false,
    id,
    class: className = '',
    onCheckedChange,
    'aria-label': ariaLabel
  }: {
    checked?: boolean;
    indeterminate?: boolean;
    disabled?: boolean;
    required?: boolean;
    id?: string;
    class?: string;
    onCheckedChange?: (checked: boolean) => void;
    'aria-label'?: string;
  } = $props();
</script>

<CheckboxPrimitive.Root
  bind:checked
  bind:indeterminate
  {disabled}
  {required}
  {id}
  {onCheckedChange}
  aria-label={ariaLabel}
  class={cn(
    'peer inline-flex size-5 shrink-0 items-center justify-center rounded-md border border-input bg-background text-primary-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary',
    className
  )}
>
  {#snippet children({ checked: isChecked, indeterminate: isIndeterminate })}
    {#if isIndeterminate}
      <Minus class="size-3.5" />
    {:else if isChecked}
      <Check class="size-3.5" />
    {/if}
  {/snippet}
</CheckboxPrimitive.Root>
