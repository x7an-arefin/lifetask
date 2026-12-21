<script lang="ts">
  import { AnimatePresence, LayoutGroup, MotionButton, MotionDiv } from '@humanspeak/svelte-motion';
  import Check from '@lucide/svelte/icons/check';
  import Eye from '@lucide/svelte/icons/eye';
  import MoreHorizontal from '@lucide/svelte/icons/more-horizontal';
  import Pencil from '@lucide/svelte/icons/pencil';
  import Plus from '@lucide/svelte/icons/plus';
  import Timer from '@lucide/svelte/icons/timer';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import { getWorkspaceService } from '@core/services/workspace.service.svelte';
  import { getTasksService } from '../data_access/tasks.service.svelte';
  import type { TaskItem, TaskSectionBucket } from '../data_access/tasks.model';
  import { SPRINGS } from '@shared/motion';
  import { Badge } from '@shared/ui/badge';
  import { Button } from '@shared/ui/button';
  import * as DropdownMenu from '@shared/ui/dropdown-menu';
  import { cn } from '@shared/utils';

  let {
    buckets = []
  }: {
    buckets?: TaskSectionBucket[];
  } = $props();

  const workspace = getWorkspaceService();
  const service = getTasksService();
  let draggedTask = $state<TaskItem | null>(null);
  let dragOverQuadrant = $state<string | null>(null);

  const quadrantStyles: Record<string, { badge: string; accent: string; subtitle: string }> = {
    do_now: {
      badge: 'Urgent + Important',
      accent: 'border-rose-500/35 bg-rose-500/5',
      subtitle: 'Tackle these first with focused time blocks.'
    },
    delegate: {
      badge: 'Urgent',
      accent: 'border-amber-500/35 bg-amber-500/5',
      subtitle: 'Hand off, batch, or streamline fast.'
    },
    do_later: {
      badge: 'Important',
      accent: 'border-emerald-500/35 bg-emerald-500/5',
      subtitle: 'Strategic deep work — schedule intentionally.'
    },
    avoid: {
      badge: 'Low Signal',
      accent: 'border-border bg-muted/30',
      subtitle: 'Defer or prune without guilt.'
    }
  };

  /**
  - @author arefin
  - @description Drops a dragged task into an Eisenhower quadrant and updates importance/urgency flags
  */
  function handleDrop(event: DragEvent, quadrantKey: string): void {
    event.preventDefault();
    const task = draggedTask;
    draggedTask = null;
    dragOverQuadrant = null;
    if (!task) return;
    service.moveToBucket(task, quadrantKey);
  }
</script>

<LayoutGroup id="eisenhower-matrix">
<div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
  {#each buckets as bucket (bucket.key)}
    {@const meta = quadrantStyles[bucket.key] ?? quadrantStyles.avoid}
    {@const activeDrop = dragOverQuadrant === bucket.key}
    <section
      aria-label={bucket.label}
      ondragover={(event) => {
        event.preventDefault();
        dragOverQuadrant = bucket.key;
      }}
      ondragleave={() => {
        if (dragOverQuadrant === bucket.key) dragOverQuadrant = null;
      }}
      ondrop={(event) => handleDrop(event, bucket.key)}
      class={cn(
        'flex min-h-60 flex-col rounded-2xl border p-4 transition-colors',
        meta.accent,
        activeDrop && 'ring-2 ring-ring'
      )}
    >
      <div class="mb-3 flex items-start justify-between gap-2">
        <div>
          <div class="flex items-center gap-2">
            <h3 class="text-sm font-semibold text-foreground">{bucket.label}</h3>
            <Badge variant="outline">{bucket.tasks.length}</Badge>
          </div>
          <p class="mt-0.5 text-xs text-muted-foreground">{meta.subtitle}</p>
        </div>
        <Button
          size="sm"
          variant="ghost"
          onclick={() => {
            service.openCreate('now');
            if (
              bucket.key === 'do_now' ||
              bucket.key === 'delegate' ||
              bucket.key === 'do_later' ||
              bucket.key === 'avoid'
            ) {
              service.formQuadrant = bucket.key;
            }
          }}
        >
          <Plus class="size-3.5" />
          Add
        </Button>
      </div>

      <div class="flex flex-1 flex-col gap-2">
        {#if bucket.tasks.length === 0}
          <div class="flex flex-1 items-center justify-center rounded-xl border border-dashed border-border/60 p-4 text-xs text-muted-foreground">
            {meta.badge} queue is empty
          </div>
        {:else}
          <AnimatePresence mode="popLayout" initial={false}>
            {#each bucket.tasks as task (task.id)}
              <MotionDiv
                key={task.id}
                layout="position"
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={SPRINGS.snappy}
                role="article"
                draggable="true"
                ondragstart={() => {
                  draggedTask = task;
                }}
                ondragend={() => {
                  draggedTask = null;
                  dragOverQuadrant = null;
                }}
                class="flex cursor-grab items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2.5 shadow-xs transition-colors hover:border-primary/40 active:cursor-grabbing"
              >
                <div class="flex min-w-0 items-center gap-2.5">
                  <MotionButton
                    type="button"
                    whileTap={{ scale: 0.85 }}
                    transition={SPRINGS.snappy}
                    onclick={() => service.completeTask(task.id)}
                    class="flex size-5 shrink-0 items-center justify-center rounded-md border border-input text-transparent hover:border-primary hover:text-primary"
                    aria-label={`Complete ${task.title}`}
                  >
                    <Check class="size-3.5" />
                  </MotionButton>
                  <button
                    type="button"
                    onclick={() => service.openQuickView(task)}
                    class="min-w-0 truncate text-left text-sm font-medium text-foreground hover:text-primary"
                  >
                    {task.title}
                  </button>
                </div>

                <div class="flex shrink-0 items-center gap-1">
                  {#if task.estimateMinutes}
                    <Badge variant="secondary" class="text-[10px]">{task.estimateMinutes}m</Badge>
                  {/if}
                  <DropdownMenu.Root>
                    <DropdownMenu.Trigger>
                      {#snippet child({ props })}
                        <Button {...props} size="icon-sm" variant="ghost" aria-label={`Move ${task.title}`}>
                          <MoreHorizontal class="size-3.5" />
                        </Button>
                      {/snippet}
                    </DropdownMenu.Trigger>
                    <DropdownMenu.Content align="end">
                      {#each buckets.filter((b) => b.key !== bucket.key) as target (target.key)}
                        <DropdownMenu.Item onSelect={() => service.moveToBucket(task, target.key)}>
                          Move to {target.label}
                        </DropdownMenu.Item>
                      {/each}
                      <DropdownMenu.Separator />
                      <DropdownMenu.Item onSelect={() => service.openQuickView(task)}>
                        <Eye class="mr-2 size-3.5" />
                        Quick View
                      </DropdownMenu.Item>
                      <DropdownMenu.Item onSelect={() => workspace.startFocus(task.id, task.estimateMinutes ?? 25, task.title)}>
                        <Timer class="mr-2 size-3.5" />
                        Focus
                      </DropdownMenu.Item>
                      <DropdownMenu.Item onSelect={() => service.openEdit(task)}>
                        <Pencil class="mr-2 size-3.5" />
                        Edit
                      </DropdownMenu.Item>
                      <DropdownMenu.Item class="text-destructive" onSelect={() => service.deleteTask(task.id)}>
                        <Trash2 class="mr-2 size-3.5" />
                        Delete
                      </DropdownMenu.Item>
                    </DropdownMenu.Content>
                  </DropdownMenu.Root>
                </div>
              </MotionDiv>
            {/each}
          </AnimatePresence>
        {/if}
      </div>
    </section>
  {/each}
</div>
</LayoutGroup>
