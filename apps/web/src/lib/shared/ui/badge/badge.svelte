<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { cn } from '@shared/utils';

  type Variant = 'default' | 'secondary' | 'outline' | 'destructive' | 'success';

  let {
    variant = 'default',
    class: className = '',
    children,
    ...rest
  }: HTMLAttributes<HTMLSpanElement> & {
    variant?: Variant;
    children?: Snippet;
  } = $props();

  const variantClasses: Record<Variant, string> = {
    default: 'bg-primary/15 text-primary border-primary/30',
    secondary: 'bg-secondary text-secondary-foreground border-border',
    outline: 'bg-transparent text-muted-foreground border-border',
    destructive: 'bg-destructive/15 text-destructive border-destructive/35',
    success: 'bg-success/15 text-success border-success/35'
  };
</script>

<span
  class={cn(
    'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide transition-colors',
    variantClasses[variant],
    className
  )}
  {...rest}
>
  {#if children}
    {@render children()}
  {/if}
</span>
