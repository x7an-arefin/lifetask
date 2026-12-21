<script lang="ts">
  import { ToggleGroup as ToggleGroupPrimitive } from 'bits-ui';
  import { MotionDiv } from '@humanspeak/svelte-motion';
  import type { Snippet } from 'svelte';
  import { SPRINGS } from '@shared/motion';
  import { cn } from '@shared/utils';

  let {
    value,
    disabled = false,
    class: className = '',
    children,
    ...rest
  }: {
    value: string;
    disabled?: boolean;
    class?: string;
    children?: Snippet;
    'aria-label'?: string;
    title?: string;
  } = $props();
</script>

<ToggleGroupPrimitive.Item {value} {disabled} {...rest}>
  {#snippet child({ props, pressed })}
    <button
      {...props}
      class={cn(
        'relative inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40',
        pressed ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
        className
      )}
    >
      {#if pressed}
        <MotionDiv
          layoutId="toggle-group-pill"
          transition={SPRINGS.snappy}
          class="absolute inset-0 rounded-lg bg-card shadow-xs"
        />
      {/if}
      <span class="relative z-10 inline-flex items-center justify-center gap-1.5">
        {#if children}
          {@render children()}
        {/if}
      </span>
    </button>
  {/snippet}
</ToggleGroupPrimitive.Item>
