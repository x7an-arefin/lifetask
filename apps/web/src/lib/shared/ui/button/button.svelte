<script lang="ts">
  import { MotionA, MotionButton } from '@humanspeak/svelte-motion';
  import type { Snippet } from 'svelte';
  import type { HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements';
  import { SPRINGS } from '@shared/motion';
  import { cn } from '@shared/utils';

  type Variant = 'default' | 'secondary' | 'outline' | 'ghost' | 'destructive';
  type Size = 'default' | 'sm' | 'lg' | 'icon' | 'icon-sm';

  type CommonProps = {
    variant?: Variant;
    size?: Size;
    href?: string;
    animated?: boolean;
    disabled?: boolean;
    class?: string;
    children?: Snippet;
  };

  let {
    variant = 'default',
    size = 'default',
    href,
    animated = true,
    disabled = false,
    style: styleProp = undefined,
    class: className = '',
    children,
    ...rest
  }: CommonProps & HTMLButtonAttributes & HTMLAnchorAttributes = $props();

  const variantClasses: Record<Variant, string> = {
    default: 'bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm',
    secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
    outline: 'border border-border bg-transparent hover:bg-accent hover:text-accent-foreground',
    ghost: 'bg-transparent hover:bg-accent hover:text-accent-foreground',
    destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive/90'
  };

  const sizeClasses: Record<Size, string> = {
    default: 'h-10 px-4 py-2 text-sm',
    sm: 'h-8 px-3 text-xs',
    lg: 'h-11 px-6 text-sm',
    icon: 'size-10 p-0',
    'icon-sm': 'size-8 p-0'
  };

  const computedClass = $derived(
    cn(
      'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50',
      variantClasses[variant],
      sizeClasses[size],
      className
    )
  );

  const isIcon = $derived(size === 'icon' || size === 'icon-sm');
  const tapMotion = $derived(
    animated && !disabled ? { scale: isIcon ? 0.9 : 0.97 } : undefined
  );
  const hoverMotion = $derived(
    animated && !disabled ? (isIcon ? { scale: 1.06 } : { y: -1 }) : undefined
  );
</script>

{#if href}
  <MotionA
    {href}
    style={styleProp ?? undefined}
    class={computedClass}
    whileHover={hoverMotion}
    whileTap={tapMotion}
    transition={SPRINGS.snappy}
    {...rest}
  >
    {#if children}
      {@render children()}
    {/if}
  </MotionA>
{:else}
  <MotionButton
    {disabled}
    style={styleProp ?? undefined}
    class={computedClass}
    whileHover={hoverMotion}
    whileTap={tapMotion}
    transition={SPRINGS.snappy}
    {...rest}
  >
    {#if children}
      {@render children()}
    {/if}
  </MotionButton>
{/if}
