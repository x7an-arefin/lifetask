<script lang="ts">
  import Check from '@lucide/svelte/icons/check';
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import * as Select from '@shared/ui/select';
  import * as Popover from '@shared/ui/popover';
  import * as Command from '@shared/ui/command';
  import { cn } from '@shared/utils';

  export interface SelectOption {
    value: string;
    label: string;
    description?: string;
    dotClass?: string;
    badge?: string;
    disabled?: boolean;
  }

  let {
    value = $bindable(''),
    options = [],
    placeholder = 'Select an option',
    searchPlaceholder = 'Search...',
    emptyText = 'No matches found.',
    searchable = false,
    disabled = false,
    size = 'default',
    id,
    class: className = '',
    triggerClass = '',
    'aria-label': ariaLabel,
    fallbackLabel,
    onValueChange
  }: {
    value?: string;
    options: SelectOption[];
    placeholder?: string;
    searchPlaceholder?: string;
    emptyText?: string;
    searchable?: boolean;
    disabled?: boolean;
    size?: 'sm' | 'default';
    id?: string;
    class?: string;
    triggerClass?: string;
    'aria-label'?: string;
    fallbackLabel?: (val: string) => string;
    onValueChange?: (value: string) => void;
  } = $props();

  let searchOpen = $state(false);
  const selected = $derived(options.find((opt) => opt.value === value));
  const displayLabel = $derived(
    selected?.label ?? (value ? (fallbackLabel ? fallbackLabel(value) : value) : placeholder)
  );
  const selectItems = $derived(options.map((opt) => ({ value: opt.value, label: opt.label, disabled: opt.disabled })));

  /**
  - @author arefin
  - @description Applies a selected option value and notifies parent listeners
  */
  function pickOption(nextValue: string): void {
    value = nextValue;
    searchOpen = false;
    onValueChange?.(nextValue);
  }
</script>

{#if searchable}
  <Popover.Root bind:open={searchOpen}>
    <Popover.Trigger
      {id}
      {disabled}
      aria-label={ariaLabel}
      class={cn(
        'flex w-full items-center justify-between gap-2 rounded-lg border border-input bg-background text-left font-medium text-foreground shadow-xs transition-colors hover:border-ring/50 hover:bg-accent/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50',
        size === 'sm' ? 'h-9 min-h-[36px] px-2.5 text-xs' : 'h-10 min-h-[40px] px-3 text-sm',
        className,
        triggerClass
      )}
    >
      <span class="flex min-w-0 flex-1 items-center gap-2 truncate">
        {#if selected?.dotClass}
          <span class="size-2.5 shrink-0 rounded-full {selected.dotClass}"></span>
        {/if}
        <span class="truncate {!selected && !value ? 'text-muted-foreground' : ''}">{displayLabel}</span>
      </span>
      <ChevronDown class="size-4 shrink-0 text-muted-foreground" />
    </Popover.Trigger>
    <Popover.Content class="w-[var(--bits-popover-anchor-width)] min-w-60 p-0">
      <Command.Root>
        <Command.Input placeholder={searchPlaceholder} />
        <Command.List>
          <Command.Empty>{emptyText}</Command.Empty>
          <Command.Group>
            {#each options as option (option.value)}
              <Command.Item
                value={`${option.label} ${option.description ?? ''} ${option.value}`}
                disabled={option.disabled}
                onSelect={() => pickOption(option.value)}
              >
                <div class="flex min-w-0 flex-1 items-center gap-2">
                  {#if option.dotClass}
                    <span class="size-2.5 shrink-0 rounded-full {option.dotClass}"></span>
                  {/if}
                  <div class="min-w-0 flex-1">
                    <p class="truncate text-sm font-medium">{option.label}</p>
                    {#if option.description}
                      <p class="truncate text-[11px] text-muted-foreground">{option.description}</p>
                    {/if}
                  </div>
                </div>
                <div class="flex shrink-0 items-center gap-1.5">
                  {#if option.badge}
                    <span class="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                      {option.badge}
                    </span>
                  {/if}
                  {#if value === option.value}
                    <Check class="size-4 text-primary" />
                  {/if}
                </div>
              </Command.Item>
            {/each}
          </Command.Group>
        </Command.List>
      </Command.Root>
    </Popover.Content>
  </Popover.Root>
{:else}
  <div class={cn('w-full', className)}>
    <Select.Root
      bind:value
      items={selectItems}
      {disabled}
      onValueChange={(nextValue) => onValueChange?.(nextValue)}
    >
      <Select.Trigger {id} {size} {disabled} aria-label={ariaLabel} class={triggerClass}>
        {#if selected?.dotClass}
          <span class="size-2.5 shrink-0 rounded-full {selected.dotClass}"></span>
        {/if}
        <span class="truncate {!selected && !value ? 'text-muted-foreground' : ''}">{displayLabel}</span>
      </Select.Trigger>
      <Select.Content>
        {#each options as option (option.value)}
          <Select.Item value={option.value} label={option.label} disabled={option.disabled}>
            <div class="flex min-w-0 flex-1 items-center gap-2">
              {#if option.dotClass}
                <span class="size-2.5 shrink-0 rounded-full {option.dotClass}"></span>
              {/if}
              <div class="min-w-0 flex-1">
                <span class="block truncate">{option.label}</span>
                {#if option.description}
                  <span class="block truncate text-[11px] font-normal text-muted-foreground">
                    {option.description}
                  </span>
                {/if}
              </div>
              {#if option.badge}
                <span class="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                  {option.badge}
                </span>
              {/if}
            </div>
          </Select.Item>
        {/each}
      </Select.Content>
    </Select.Root>
  </div>
{/if}
