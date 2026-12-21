<script lang="ts">
  import { Tabs as TabsPrimitive } from 'bits-ui';
  import { MotionDiv } from '@humanspeak/svelte-motion';
  import type { Snippet } from 'svelte';
  import { SPRINGS } from '@shared/motion';
  import { cn } from '@shared/utils';

  let {
    value,
    disabled = false,
    class: className = '',
    children
  }: {
    value: string;
    disabled?: boolean;
    class?: string;
    children?: Snippet;
  } = $props();
</script>

<TabsPrimitive.Trigger {value} {disabled}>
  {#snippet child({ props })}
    {@const active = props['data-state'] === 'active'}
    <button
      {...props}
      class={cn(
        'relative inline-flex min-h-9 items-center justify-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40',
        active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
        className
      )}
    >
      {#if active}
        <MotionDiv
          layoutId="tabs-active-pill"
          transition={SPRINGS.snappy}
          class="absolute inset-0 rounded-lg bg-card shadow-xs"
        />
      {/if}
      <span class="relative z-10 inline-flex items-center justify-center gap-2">
        {#if children}
          {@render children()}
        {/if}
      </span>
    </button>
  {/snippet}
</TabsPrimitive.Trigger>
