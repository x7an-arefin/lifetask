<script lang="ts">
  import { DropdownMenu as DropdownMenuPrimitive } from 'bits-ui';
  import { cn } from '@shared/utils';

  let { class: className = '' }: { class?: string } = $props();
</script>

<DropdownMenuPrimitive.Separator class={cn('my-1 h-px bg-border', className)} />
