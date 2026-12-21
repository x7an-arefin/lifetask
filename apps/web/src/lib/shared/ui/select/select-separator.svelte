<script lang="ts">
  import { cn } from '@shared/utils';

  let { class: className = '' }: { class?: string } = $props();
</script>

<div class={cn('my-1 h-px bg-border', className)}></div>
