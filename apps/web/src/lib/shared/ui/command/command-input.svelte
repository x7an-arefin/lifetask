<script lang="ts">
  import { Command as CommandPrimitive } from 'bits-ui';
  import Search from '@lucide/svelte/icons/search';
  import { cn } from '@shared/utils';

  let {
    value = $bindable(''),
    placeholder = 'Type a command or search...',
    class: className = '',
    ...rest
  }: {
    value?: string;
    placeholder?: string;
    class?: string;
    autofocus?: boolean;
  } = $props();
</script>

<div class="flex items-center gap-2 border-b border-border px-3">
  <Search class="size-4 shrink-0 text-muted-foreground" />
  <CommandPrimitive.Input
    bind:value
    {placeholder}
    class={cn(
      'flex h-11 w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50',
      className
    )}
    {...rest}
  />
</div>
