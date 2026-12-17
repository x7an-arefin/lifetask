<script lang="ts">
  import type { HTMLTextareaAttributes } from 'svelte/elements';
  import { cn } from '@shared/utils';

  let {
    value = $bindable(),
    class: className = '',
    ...rest
  }: HTMLTextareaAttributes = $props();
</script>

<textarea
  bind:value
  class={cn(
    'flex min-h-24 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50',
    className
  )}
  {...rest}
></textarea>
