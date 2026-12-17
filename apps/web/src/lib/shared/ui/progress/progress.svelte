<script lang="ts">
  import { cn } from '@shared/utils';

  let {
    value = 0,
    max = 100,
    class: className = ''
  }: { value?: number; max?: number; class?: string } = $props();

  const percent = $derived(Math.min(100, Math.max(0, max > 0 ? (value / max) * 100 : 0)));
</script>

<div
  role="progressbar"
  aria-valuemin={0}
  aria-valuemax={max}
  aria-valuenow={value}
  class={cn('relative h-2 w-full overflow-hidden rounded-full bg-muted', className)}
>
  <div
    class="h-full bg-primary transition-all duration-300"
    style={`width: ${percent}%`}
  ></div>
</div>
