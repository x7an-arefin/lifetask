<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { cn } from '@shared/utils';
  import { markdownToHtml } from './markdown';

  let {
    content = '',
    serif = false,
    emptyText = 'Nothing written yet.',
    class: className = '',
    onToggleTask
  }: {
    content?: string;
    serif?: boolean;
    emptyText?: string;
    class?: string;
    onToggleTask?: (taskIndex: number, checked: boolean) => void;
  } = $props();

  let containerEl = $state<HTMLElement>();

  const renderedHtml = $derived(content.trim() ? markdownToHtml(content) : '');

  /**
  - @author arefin
  - @description Forwards interactive tasklist checkbox changes inside rendered Markdown previews
  */
  function handleCheckboxChange(event: Event): void {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || target.type !== 'checkbox') return;
    if (!onToggleTask || !containerEl) {
      target.checked = !target.checked;
      return;
    }
    const checkboxes = [...containerEl.querySelectorAll('ul[data-type="taskList"] input[type="checkbox"]')];
    const index = checkboxes.indexOf(target);
    if (index >= 0) {
      onToggleTask(index, target.checked);
    }
  }

  onMount(() => {
    containerEl?.addEventListener('change', handleCheckboxChange);
  });

  onDestroy(() => {
    containerEl?.removeEventListener('change', handleCheckboxChange);
  });
</script>

{#if renderedHtml}
  <div
    bind:this={containerEl}
    class={cn('tiptap tiptap-readonly', serif && 'font-serif text-[1rem] leading-relaxed', className)}
  >
    {@html renderedHtml}
  </div>
{:else}
  <p class={cn('text-sm italic text-muted-foreground', className)}>{emptyText}</p>
{/if}
