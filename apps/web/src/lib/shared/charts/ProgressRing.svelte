<script lang="ts">
  import { cn } from '@shared/utils';

  let {
    value = 0,
    size = 56,
    strokeWidth = 5,
    label,
    class: className = ''
  }: {
    value?: number;
    size?: number;
    strokeWidth?: number;
    label?: string;
    class?: string;
  } = $props();

  const clamped = $derived(Math.max(0, Math.min(100, Math.round(value))));
  const radius = $derived((size - strokeWidth) / 2);
  const circumference = $derived(2 * Math.PI * radius);
  const dashOffset = $derived(circumference * (1 - clamped / 100));
</script>

<div class={cn('relative inline-flex shrink-0 items-center justify-center', className)} style={`width:${size}px;height:${size}px`}>
  <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} class="-rotate-90">
    <circle
      cx={size / 2}
      cy={size / 2}
      r={radius}
      fill="none"
      stroke="currentColor"
      stroke-width={strokeWidth}
      class="text-muted/70"
    />
    <circle
      cx={size / 2}
      cy={size / 2}
      r={radius}
      fill="none"
      stroke="currentColor"
      stroke-width={strokeWidth}
      stroke-dasharray={circumference}
      stroke-dashoffset={dashOffset}
      stroke-linecap="round"
      class="text-primary transition-[stroke-dashoffset] duration-500 ease-out"
    />
  </svg>
  <span class="absolute text-[11px] font-semibold text-foreground">
    {label ?? `${clamped}%`}
  </span>
</div>
