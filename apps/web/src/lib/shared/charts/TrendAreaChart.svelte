<script lang="ts">
  export interface TrendSeries {
    id: string;
    label: string;
    color: string;
    values: Array<number | null>;
  }

  export interface PreviousTrendSeries {
    id: string;
    color: string;
    values: Array<number | null>;
  }

  let {
    labels = [],
    series = [],
    previousSeries = [],
    min = 1,
    max = 5,
    height = 196
  }: {
    labels?: string[];
    series?: TrendSeries[];
    previousSeries?: PreviousTrendSeries[];
    min?: number;
    max?: number;
    height?: number;
  } = $props();

  let hoverIndex = $state<number | null>(null);

  const width = 640;
  const padLeft = 28;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 26;
  const plotWidth = width - padLeft - padRight;
  const plotHeight = $derived(height - padTop - padBottom);
  const pointCount = $derived(Math.max(labels.length, ...series.map((s) => s.values.length), 1));
  const ticks = $derived(Array.from({ length: max - min + 1 }, (_, i) => min + i));

  /**
  - @author arefin
  - @description Computes horizontal SVG coordinate for a given sample index across the plot domain
  */
  function getX(index: number): number {
    if (pointCount <= 1) return padLeft + plotWidth / 2;
    return padLeft + (index / (pointCount - 1)) * plotWidth;
  }

  /**
  - @author arefin
  - @description Computes vertical SVG coordinate scaled linearly between configured min and max bounds
  */
  function getY(value: number): number {
    const ratio = (value - min) / Math.max(max - min, 1);
    return padTop + (1 - Math.max(0, Math.min(1, ratio))) * plotHeight;
  }

  /**
  - @author arefin
  - @description Builds smooth quadratic SVG path segments across non-null metric samples
  */
  function buildLinePath(values: Array<number | null>): string {
    const segments: string[] = [];
    let activeStart = true;
    let prevX = 0;
    let prevY = 0;

    values.forEach((value, index) => {
      if (value === null || Number.isNaN(value)) {
        activeStart = true;
        return;
      }
      const x = getX(index);
      const y = getY(value);
      if (activeStart) {
        segments.push(`M ${x.toFixed(1)} ${y.toFixed(1)}`);
        activeStart = false;
      } else {
        const midX = ((prevX + x) / 2).toFixed(1);
        segments.push(`Q ${midX} ${prevY.toFixed(1)}, ${x.toFixed(1)} ${y.toFixed(1)}`);
      }
      prevX = x;
      prevY = y;
    });

    return segments.join(' ');
  }

  /**
  - @author arefin
  - @description Builds a closed SVG area path beneath the primary line down to the baseline
  */
  function buildAreaPath(values: Array<number | null>): string {
    const points = values
      .map((value, index) => (value === null || Number.isNaN(value) ? null : { x: getX(index), y: getY(value) }))
      .filter((pt): pt is { x: number; y: number } => pt !== null);
    if (points.length < 2) return '';
    const line = buildLinePath(values);
    const baseline = padTop + plotHeight;
    return `${line} L ${points[points.length - 1].x.toFixed(1)} ${baseline.toFixed(1)} L ${points[0].x.toFixed(1)} ${baseline.toFixed(1)} Z`;
  }

  /**
  - @author arefin
  - @description Formats axis tick labels concisely to prevent crowding across dense date ranges
  */
  function formatAxisLabel(raw: string): string {
    if (raw.length >= 10 && raw[4] === '-') {
      return raw.slice(5);
    }
    return raw;
  }
</script>

<div class="space-y-2.5">
  <div class="relative w-full">
    <svg
      viewBox={`0 0 ${width} ${height}`}
      class="h-auto w-full overflow-visible"
      role="img"
      aria-label="Trend line chart"
    >
      {#each ticks as tick}
        {@const y = getY(tick)}
        <line
          x1={padLeft}
          y1={y}
          x2={width - padRight}
          y2={y}
          stroke="var(--border)"
          stroke-dasharray="3 3"
          stroke-width="1"
        />
        <text
          x={padLeft - 8}
          y={y + 3}
          text-anchor="end"
          fill="var(--muted-foreground)"
          font-size="10"
        >
          {tick}
        </text>
      {/each}

      {#each previousSeries as prev}
        {@const prevPath = buildLinePath(prev.values)}
        {#if prevPath}
          <path
            d={prevPath}
            fill="none"
            stroke={prev.color}
            stroke-width="1.5"
            stroke-dasharray="4 4"
            stroke-opacity="0.45"
          />
        {/if}
      {/each}

      {#if series[0]}
        {@const area = buildAreaPath(series[0].values)}
        {#if area}
          <path d={area} fill={series[0].color} fill-opacity="0.1" />
        {/if}
      {/if}

      {#each series as item}
        {@const path = buildLinePath(item.values)}
        {#if path}
          <path
            d={path}
            fill="none"
            stroke={item.color}
            stroke-width="2.25"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        {/if}
      {/each}

      {#if hoverIndex !== null}
        {@const hx = getX(hoverIndex)}
        <line
          x1={hx}
          y1={padTop}
          x2={hx}
          y2={padTop + plotHeight}
          stroke="var(--ring)"
          stroke-width="1"
          stroke-dasharray="2 2"
        />
      {/if}

      {#each labels as _, index}
        {@const x = getX(index)}
        {@const colWidth = Math.max(plotWidth / pointCount, 12)}
        <rect
          x={x - colWidth / 2}
          y={padTop}
          width={colWidth}
          height={plotHeight}
          fill="transparent"
          role="presentation"
          onmouseenter={() => {
            hoverIndex = index;
          }}
          onmouseleave={() => {
            hoverIndex = null;
          }}
        />
        {#each series as item}
          {@const val = item.values[index]}
          {#if val !== null && val !== undefined && !Number.isNaN(val)}
            <circle
              cx={x}
              cy={getY(val)}
              r={hoverIndex === index ? 4.5 : 2.5}
              fill={item.color}
              stroke="var(--card)"
              stroke-width="1.5"
              class="pointer-events-none transition-all"
            />
          {/if}
        {/each}
      {/each}

      {#if labels.length > 0}
        {@const step = Math.max(1, Math.ceil(labels.length / 6))}
        {#each labels as label, idx}
          {#if idx % step === 0 || idx === labels.length - 1}
            <text
              x={getX(idx)}
              y={height - 6}
              text-anchor={idx === 0 ? 'start' : idx === labels.length - 1 ? 'end' : 'middle'}
              fill="var(--muted-foreground)"
              font-size="10"
            >
              {formatAxisLabel(label)}
            </text>
          {/if}
        {/each}
      {/if}
    </svg>

    {#if hoverIndex !== null && labels[hoverIndex]}
      <div class="pointer-events-none absolute top-2 right-2 rounded-lg border border-border bg-popover/95 px-2.5 py-1.5 text-xs shadow-md backdrop-blur">
        <p class="font-medium text-foreground">{labels[hoverIndex]}</p>
        <div class="mt-1 space-y-0.5">
          {#each series as item}
            {@const val = item.values[hoverIndex]}
            <div class="flex items-center justify-between gap-3 text-[11px]">
              <span class="flex items-center gap-1.5 text-muted-foreground">
                <span class="inline-block size-2 rounded-full" style={`background:${item.color}`}></span>
                {item.label}
              </span>
              <span class="font-semibold text-foreground">{val ?? '—'}</span>
            </div>
          {/each}
        </div>
      </div>
    {/if}
  </div>

  <div class="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
    {#each series as item}
      <span class="inline-flex items-center gap-1.5">
        <span class="inline-block size-2.5 rounded-full" style={`background:${item.color}`}></span>
        {item.label}
      </span>
    {/each}
    {#if previousSeries.length > 0}
      <span class="inline-flex items-center gap-1.5">
        <span class="inline-block w-4 border-t border-dashed border-muted-foreground"></span>
        Previous period
      </span>
    {/if}
  </div>
</div>
