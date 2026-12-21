<script lang="ts">
  import Plus from '@lucide/svelte/icons/plus';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import { Input } from '@shared/ui/input';
  import { Button } from '@shared/ui/button';
  import { cn } from '@shared/utils';

  let {
    value = $bindable(''),
    presets = ['Phone', 'Email', 'Company', 'City', 'Coffee Order', 'Gift Idea'],
    id,
    class: className = ''
  }: {
    value?: string;
    presets?: string[];
    id?: string;
    class?: string;
  } = $props();

  let rows = $state<Array<{ id: string; key: string; val: string }>>([]);
  let lastSerialized = '';

  $effect(() => {
    if (value === lastSerialized) return;
    lastSerialized = value;
    const parsed = value
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line, index) => {
        const sep = line.indexOf(':');
        return sep === -1
          ? { id: `row-${index}`, key: line, val: '' }
          : { id: `row-${index}`, key: line.slice(0, sep).trim(), val: line.slice(sep + 1).trim() };
      });
    rows = parsed;
  });

  /**
  - @author arefin
  - @description Serializes structured key-value rows back into colon-delimited lines
  */
  function syncToText(): void {
    const text = rows
      .filter((r) => r.key.trim() || r.val.trim())
      .map((r) => `${r.key.trim()}: ${r.val.trim()}`)
      .join('\n');
    lastSerialized = text;
    value = text;
  }

  /**
  - @author arefin
  - @description Appends a new editable attribute row with an optional suggested label
  */
  function addRow(defaultKey = ''): void {
    rows = [...rows, { id: crypto.randomUUID(), key: defaultKey, val: '' }];
    syncToText();
  }

  /**
  - @author arefin
  - @description Removes an attribute row and updates the bound text value
  */
  function removeRow(rowId: string): void {
    rows = rows.filter((r) => r.id !== rowId);
    syncToText();
  }
</script>

<div {id} class={cn('flex flex-col gap-2.5', className)}>
  {#if rows.length > 0}
    <div class="flex flex-col gap-2">
      {#each rows as row (row.id)}
        <div class="flex items-center gap-2">
          <Input
            bind:value={row.key}
            oninput={syncToText}
            placeholder="Label (e.g., Coffee)"
            size="sm"
            class="w-2/5"
          />
          <Input
            bind:value={row.val}
            oninput={syncToText}
            placeholder="Value (e.g., Oat latte)"
            size="sm"
            class="flex-1"
          />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onclick={() => removeRow(row.id)}
            aria-label="Remove detail row"
          >
            <Trash2 class="size-3.5 text-destructive" />
          </Button>
        </div>
      {/each}
    </div>
  {/if}

  <div class="flex flex-wrap items-center gap-1.5">
    <Button type="button" variant="outline" size="sm" onclick={() => addRow('')}>
      <Plus class="size-3.5" />
      Add Detail
    </Button>
    {#each presets.filter((p) => !rows.some((r) => r.key.toLowerCase() === p.toLowerCase())).slice(0, 4) as preset (preset)}
      <button
        type="button"
        onclick={() => addRow(preset)}
        class="rounded-full border border-border bg-card px-2.5 py-1 text-[11px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
      >
        + {preset}
      </button>
    {/each}
  </div>
</div>
