<script lang="ts">
  import { AnimatePresence, LayoutGroup, MotionButton, MotionDiv } from '@humanspeak/svelte-motion';
  import Check from '@lucide/svelte/icons/check';
  import Eye from '@lucide/svelte/icons/eye';
  import MoreHorizontal from '@lucide/svelte/icons/more-horizontal';
  import Pencil from '@lucide/svelte/icons/pencil';
  import Pin from '@lucide/svelte/icons/pin';
  import Plus from '@lucide/svelte/icons/plus';
  import Timer from '@lucide/svelte/icons/timer';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import { getWorkspaceService } from '@core/services/workspace.service.svelte';
  import { getTasksService } from '../data_access/tasks.service.svelte';
  import type { TaskItem, TaskSectionBucket } from '../data_access/tasks.model';
  import { markdownToPlainText } from '@shared/editor/markdown';
  import { SPRINGS } from '@shared/motion';
  import { Badge } from '@shared/ui/badge';
  import { Button } from '@shared/ui/button';
  import * as DropdownMenu from '@shared/ui/dropdown-menu';
  import { cn } from '@shared/utils';

  let {
    buckets = [],
    mostUrgentTaskId = null
  }: {
    buckets?: TaskSectionBucket[];
    mostUrgentTaskId?: string | null;
  } = $props();

  const workspace = getWorkspaceService();
  const service = getTasksService();
  let draggedTask = $state<TaskItem | null>(null);
  let dragOverBucket = $state<string | null>(null);

  /**
  - @author arefin
  - @description Handles drag-over events on board columns to permit dropping task cards
  */
  function handleDragOver(event: DragEvent, bucketKey: string): void {
    event.preventDefault();
    dragOverBucket = bucketKey;
  }

  /**
  - @author arefin
  - @description Drops the dragged task into the target workflow column and persists the status transition
  */
  function handleDrop(event: DragEvent, bucketKey: string): void {
    event.preventDefault();
    const task = draggedTask;
    draggedTask = null;
    dragOverBucket = null;
    if (!task) return;
    service.moveToBucket(task, bucketKey);
  }
</script>

<LayoutGroup id="kanban-board">
<div class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
  {#each buckets as bucket (bucket.key)}
    {@const isTarget = dragOverBucket === bucket.key}
    <div
      role="region"
      aria-label={`${bucket.label} column`}
      ondragover={(event) => handleDragOver(event, bucket.key)}
      ondragleave={() => {
        if (dragOverBucket === bucket.key) dragOverBucket = null;
      }}
      ondrop={(event) => handleDrop(event, bucket.key)}
      class={cn(
        'flex min-h-64 flex-col rounded-2xl border p-3 transition-colors',
        isTarget ? 'border-primary bg-primary/5' : 'border-border bg-card/50'
      )}
    >
      <div class="mb-3 flex items-center justify-between gap-2 px-1">
        <div class="flex items-center gap-2">
          <h3 class="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {bucket.label}
          </h3>
          <Badge variant="outline">{bucket.tasks.length}</Badge>
        </div>
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label={`Add task to ${bucket.label}`}
          onclick={() => service.openCreate(bucket.key === 'active' ? 'now' : bucket.key)}
        >
          <Plus class="size-3.5" />
        </Button>
      </div>

      <div class="flex flex-1 flex-col gap-2.5">
        {#if bucket.tasks.length === 0}
          <div class="flex flex-1 items-center justify-center rounded-xl border border-dashed border-border/60 p-4 text-center text-xs text-muted-foreground">
            Drop task here
          </div>
        {:else}
          <AnimatePresence mode="popLayout" initial={false}>
            {#each bucket.tasks as task (task.id)}
              {@const isNextUrgent = task.id === mostUrgentTaskId}
              {@const excerpt = task.description ? markdownToPlainText(task.description) : ''}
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
                  dragOverBucket = null;
                }}
                class={cn(
                  'group cursor-grab rounded-xl border bg-card p-3 shadow-xs transition-colors hover:border-primary/40 hover:shadow-sm active:cursor-grabbing',
                  isNextUrgent ? 'border-primary/50' : 'border-border'
                )}
              >
                <div class="flex items-start justify-between gap-2">
                  <div class="flex min-w-0 items-start gap-2">
                    <MotionButton
                      type="button"
                      whileTap={{ scale: 0.85 }}
                      transition={SPRINGS.snappy}
                      onclick={() => service.completeTask(task.id)}
                      class="mt-0.5 flex size-4.5 shrink-0 items-center justify-center rounded border border-input text-transparent hover:border-primary hover:text-primary"
                      aria-label={`Complete ${task.title}`}
                    >
                      <Check class="size-3" />
                    </MotionButton>
                    <button
                      type="button"
                      onclick={() => service.openQuickView(task)}
                      class="min-w-0 text-left text-sm font-medium leading-snug text-foreground hover:text-primary"
                    >
                      {task.title}
                    </button>
                  </div>

                  <DropdownMenu.Root>
                    <DropdownMenu.Trigger>
                      {#snippet child({ props })}
                        <Button
                          {...props}
                          variant="ghost"
                          size="icon-sm"
                          class="h-6 w-6 shrink-0"
                          aria-label={`Actions for ${task.title}`}
                        >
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
                        Start Focus
                      </DropdownMenu.Item>
                      <DropdownMenu.Item onSelect={() => service.openEdit(task)}>
                        <Pencil class="mr-2 size-3.5" />
                        Edit
                      </DropdownMenu.Item>
                      <DropdownMenu.Item onSelect={() => service.togglePin(task)}>
                        <Pin class="mr-2 size-3.5" />
                        {task.isPinned ? 'Unpin' : 'Pin'}
                      </DropdownMenu.Item>
                      <DropdownMenu.Separator />
                      <DropdownMenu.Item class="text-destructive" onSelect={() => service.deleteTask(task.id)}>
                        <Trash2 class="mr-2 size-3.5" />
                        Delete
                      </DropdownMenu.Item>
                    </DropdownMenu.Content>
                  </DropdownMenu.Root>
                </div>

                {#if excerpt}
                  <p class="mt-1.5 line-clamp-2 pl-6 text-xs text-muted-foreground">{excerpt}</p>
                {/if}

                <div class="mt-2.5 flex flex-wrap items-center gap-1.5 pl-6">
                  {#if task.isPinned}
                    <Badge variant="default" class="text-[10px]">Pinned</Badge>
                  {/if}
                  {#if task.estimateMinutes}
                    <Badge variant="secondary" class="text-[10px]">{task.estimateMinutes}m</Badge>
                  {/if}
                  {#if task.progressPercent > 0}
                    <Badge variant="outline" class="text-[10px]">{task.progressPercent}%</Badge>
                  {/if}
                </div>
              </MotionDiv>
            {/each}
          </AnimatePresence>
        {/if}
      </div>
    </div>
  {/each}
</div>
</LayoutGroup>
