<script lang="ts">
  import { Command as CommandPrimitive } from 'bits-ui';
  import { cn } from '@shared/utils';

  let { class: className = '' }: { class?: string } = $props();
</script>

<CommandPrimitive.Separator class={cn('my-1 h-px bg-border', className)} />
