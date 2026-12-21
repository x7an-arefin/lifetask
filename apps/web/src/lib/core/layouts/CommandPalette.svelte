<script lang="ts">
  import { goto } from '$app/navigation';
  import BookOpen from '@lucide/svelte/icons/book-open';
  import CalendarDays from '@lucide/svelte/icons/calendar-days';
  import CheckSquare from '@lucide/svelte/icons/check-square';
  import Compass from '@lucide/svelte/icons/compass';
  import FileText from '@lucide/svelte/icons/file-text';
  import Flame from '@lucide/svelte/icons/flame';
  import LoaderCircle from '@lucide/svelte/icons/loader-circle';
  import Search from '@lucide/svelte/icons/search';
  import Settings from '@lucide/svelte/icons/settings';
  import Smile from '@lucide/svelte/icons/smile';
  import StickyNote from '@lucide/svelte/icons/sticky-note';
  import Users from '@lucide/svelte/icons/users';
  import { getWorkspaceService } from '@core/services/workspace.service.svelte';
  import { Badge } from '@shared/ui/badge';
  import * as Command from '@shared/ui/command';
  import * as Dialog from '@shared/ui/dialog';

  const workspace = getWorkspaceService();

  const quickCommands = [
    { id: 'cmd-today', label: 'Today Command Center', hint: 'Overview', href: '/today', icon: Compass },
    { id: 'cmd-tasks', label: 'Go to Tasks', hint: 'Shortcut: T', href: '/tasks', icon: CheckSquare },
    { id: 'cmd-calendar', label: 'Go to Calendar', hint: 'Daily Plan', href: '/calendar', icon: CalendarDays },
    { id: 'cmd-habits', label: 'Go to Habits', hint: 'Shortcut: H', href: '/habits', icon: Flame },
    { id: 'cmd-notes', label: 'Go to Notes', hint: 'Shortcut: N', href: '/notes', icon: FileText },
    { id: 'cmd-journal', label: 'Go to Journal', hint: 'Shortcut: J', href: '/journal', icon: BookOpen },
    { id: 'cmd-people', label: 'Go to People', hint: 'Shortcut: R', href: '/people', icon: Users },
    { id: 'cmd-settings', label: 'Workspace Settings', hint: 'Ctrl+,', href: '/settings', icon: Settings }
  ];

  const filteredCommands = $derived.by(() => {
    const q = workspace.globalQuery.trim().toLowerCase();
    if (!q) return quickCommands;
    return quickCommands.filter(
      (cmd) => cmd.label.toLowerCase().includes(q) || cmd.hint.toLowerCase().includes(q)
    );
  });

  /**
  - @author arefin
  - @description Closes the command palette and navigates to the chosen workspace route
  */
  async function openRoute(href: string): Promise<void> {
    workspace.globalSearchOpen = false;
    await goto(href);
  }

  /**
  - @author arefin
  - @description Closes the command palette and opens a global quick-capture overlay
  */
  function runOverlayAction(action: 'mood' | 'quick-note'): void {
    workspace.globalSearchOpen = false;
    if (action === 'mood') {
      workspace.openMoodSheet();
    } else {
      workspace.quickNoteOpen = true;
    }
  }
</script>

<Dialog.Root bind:open={workspace.globalSearchOpen}>
  <Dialog.Content class="max-w-2xl p-0" showClose={false}>
    <Dialog.Title class="sr-only">Command Palette and Global Search</Dialog.Title>
    <Dialog.Description class="sr-only">
      Search across tasks, notes, journal entries, habits, and navigation commands.
    </Dialog.Description>
    <Command.Root shouldFilter={false} class="rounded-2xl border-0 bg-card">
      <div class="flex items-center border-b border-border px-3">
        <Search class="mr-2 size-4 shrink-0 text-muted-foreground" />
        <input
          type="text"
          value={workspace.globalQuery}
          oninput={(event) => workspace.runGlobalSearch(event.currentTarget.value)}
          placeholder="Search tasks, notes, people, or jump to a view..."
          class="h-12 w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
        />
        {#if workspace.globalSearchBusy}
          <LoaderCircle class="size-4 shrink-0 animate-spin text-muted-foreground" />
        {:else}
          <kbd class="hidden rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground sm:inline">
            ESC
          </kbd>
        {/if}
      </div>

      <Command.List class="max-h-[26rem] overflow-y-auto p-2">
        {#if workspace.globalQuery.trim() && workspace.globalResults.length > 0}
          <Command.Group heading="Workspace Matches">
            {#each workspace.globalResults as item (`${item.type}-${item.id}`)}
              <Command.Item
                value={`${item.type}-${item.id}-${item.title}`}
                onSelect={() => openRoute(item.href)}
                class="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5"
              >
                <div class="min-w-0">
                  <p class="truncate text-sm font-medium text-foreground">{item.title}</p>
                  {#if item.subtitle}
                    <p class="truncate text-[11px] text-muted-foreground">{item.subtitle}</p>
                  {/if}
                </div>
                <Badge variant="secondary">{item.type}</Badge>
              </Command.Item>
            {/each}
          </Command.Group>
        {/if}

        {#if !workspace.globalQuery.trim() || 'mood check-in quick note scratchpad'.includes(workspace.globalQuery.trim().toLowerCase())}
          <Command.Group heading="Quick Capture">
            <Command.Item
              value="action-mood"
              onSelect={() => runOverlayAction('mood')}
              class="flex items-center justify-between rounded-xl px-3 py-2"
            >
              <span class="flex items-center gap-2.5 text-sm">
                <Smile class="size-4 text-primary" />
                Log Today's Mood & Energy
              </span>
              <span class="text-[11px] text-muted-foreground">M</span>
            </Command.Item>
            <Command.Item
              value="action-quick-note"
              onSelect={() => runOverlayAction('quick-note')}
              class="flex items-center justify-between rounded-xl px-3 py-2"
            >
              <span class="flex items-center gap-2.5 text-sm">
                <StickyNote class="size-4 text-primary" />
                Open Quick Note Scratchpad
              </span>
              <span class="text-[11px] text-muted-foreground">Drawer</span>
            </Command.Item>
          </Command.Group>
        {/if}

        {#if filteredCommands.length > 0}
          <Command.Group heading="Navigation">
            {#each filteredCommands as item (item.id)}
              {@const Icon = item.icon}
              <Command.Item
                value={item.id}
                onSelect={() => openRoute(item.href)}
                class="flex items-center justify-between rounded-xl px-3 py-2"
              >
                <span class="flex items-center gap-2.5 text-sm">
                  <Icon class="size-4 text-muted-foreground" />
                  {item.label}
                </span>
                <span class="text-[11px] text-muted-foreground">{item.hint}</span>
              </Command.Item>
            {/each}
          </Command.Group>
        {/if}

        {#if workspace.globalQuery.trim() && !workspace.globalSearchBusy && workspace.globalResults.length === 0 && filteredCommands.length === 0}
          <div class="py-8 text-center text-sm text-muted-foreground">
            No matching tasks, notes, contacts, or commands found.
          </div>
        {/if}
      </Command.List>
    </Command.Root>
  </Dialog.Content>
</Dialog.Root>
