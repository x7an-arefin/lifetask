<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLInputAttributes } from 'svelte/elements';
  import { cn } from '@shared/utils';

  let {
    value = $bindable(),
    size = 'default',
    invalid = false,
    leading,
    trailing,
    class: className = '',
    ...rest
  }: Omit<HTMLInputAttributes, 'size'> & {
    size?: 'sm' | 'default' | 'lg';
    invalid?: boolean;
    leading?: Snippet;
    trailing?: Snippet;
  } = $props();

  const sizeClasses = {
    sm: 'h-9 text-xs',
    default: 'h-10 text-sm',
    lg: 'h-11 text-sm'
  };
</script>

{#if leading || trailing}
  <div
    class={cn(
      'flex w-full items-center gap-2 rounded-lg border border-input bg-background px-3 text-foreground shadow-xs transition-colors focus-within:ring-2 focus-within:ring-ring',
      invalid && 'border-destructive focus-within:ring-destructive',
      sizeClasses[size],
      className
    )}
  >
    {#if leading}
      <span class="flex shrink-0 items-center text-muted-foreground">
        {@render leading()}
      </span>
    {/if}
    <input
      bind:value
      aria-invalid={invalid || undefined}
      class="min-w-0 flex-1 bg-transparent text-inherit placeholder:text-muted-foreground focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
      {...rest}
    />
    {#if trailing}
      <span class="flex shrink-0 items-center text-muted-foreground">
        {@render trailing()}
      </span>
    {/if}
  </div>
{:else}
  <input
    bind:value
    aria-invalid={invalid || undefined}
    class={cn(
      'flex w-full rounded-lg border border-input bg-background px-3 py-2 text-foreground shadow-xs transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50',
      invalid && 'border-destructive focus-visible:ring-destructive',
      sizeClasses[size],
      className
    )}
    {...rest}
  />
{/if}
