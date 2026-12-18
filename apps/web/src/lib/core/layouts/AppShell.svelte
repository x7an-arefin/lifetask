<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Component } from 'svelte';
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { toggleMode, mode } from 'mode-watcher';
  import CheckSquare from '@lucide/svelte/icons/check-square';
  import CalendarDays from '@lucide/svelte/icons/calendar-days';
  import Flame from '@lucide/svelte/icons/flame';
  import BookOpen from '@lucide/svelte/icons/book-open';
  import FileText from '@lucide/svelte/icons/file-text';
  import Users from '@lucide/svelte/icons/users';
  import Smile from '@lucide/svelte/icons/smile';
  import StickyNote from '@lucide/svelte/icons/sticky-note';
  import Archive from '@lucide/svelte/icons/archive';
  import Layers from '@lucide/svelte/icons/layers';
  import Target from '@lucide/svelte/icons/target';
  import FolderKanban from '@lucide/svelte/icons/folder-kanban';
  import LayoutTemplate from '@lucide/svelte/icons/layout-template';
  import Sparkles from '@lucide/svelte/icons/sparkles';
  import Plug from '@lucide/svelte/icons/plug';
  import {vault,lock} from '@core/vault/vault.svelte';
  import Settings from '@lucide/svelte/icons/settings';
  import Search from '@lucide/svelte/icons/search';
  import PanelLeftClose from '@lucide/svelte/icons/panel-left-close';
  import PanelLeftOpen from '@lucide/svelte/icons/panel-left-open';
  import Sun from '@lucide/svelte/icons/sun';
  import Moon from '@lucide/svelte/icons/moon';
  import LogOut from '@lucide/svelte/icons/log-out';
  import Timer from '@lucide/svelte/icons/timer';
  import Check from '@lucide/svelte/icons/check';
  import X from '@lucide/svelte/icons/x';
  import ShieldCheck from '@lucide/svelte/icons/shield-check';
  import LoaderCircle from '@lucide/svelte/icons/loader-circle';
  import * as Accordion from '@shared/ui/accordion';
  import * as Sheet from '@shared/ui/sheet';
  import { Button } from '@shared/ui/button';
  import { Input } from '@shared/ui/input';
  import { Textarea } from '@shared/ui/textarea';
  import { Label } from '@shared/ui/label';
  import { Badge } from '@shared/ui/badge';
  import FormSheet from '@shared/components/FormSheet.svelte';
  import { WorkspaceService, setWorkspaceService } from '@core/services/workspace.service.svelte';

  let { children }: { children: Snippet } = $props();

  const workspace = setWorkspaceService(new WorkspaceService());

  interface NavTile {
    label: string;
    href: string;
    icon: Component<{ class?: string }>;
  }

  interface NavGroup {
    id: string;
    name: string;
    items: NavTile[];
  }

  const navGroups: NavGroup[] = [
    {
      id: 'everyday',
      name: 'Everyday',
      items: [
        { label: 'Tasks', href: '/tasks', icon: CheckSquare },
        { label: 'Calendar', href: '/calendar', icon: CalendarDays },
        { label: 'Habits', href: '/habits', icon: Flame },
        { label: 'Journal', href: '/journal', icon: BookOpen },
        { label: 'Notes', href: '/notes', icon: FileText },
        { label: 'People', href: '/people', icon: Users },
        { label: 'Mood', href: '/mood', icon: Smile },
        { label: 'Quick Note', href: '/quick-note', icon: StickyNote },
        { label: 'Logbook', href: '/logbook', icon: Archive }
      ]
    },
    {
      id: 'workspace',
      name: 'Your Space',
      items: [
        { label: 'Areas', href: '/areas', icon: Layers },
        { label: 'Goals', href: '/goals', icon: Target },
        { label: 'Notebooks', href: '/notebooks', icon: FolderKanban },
        { label: 'Templates', href: '/journal/templates', icon: LayoutTemplate },
        { label: 'Memories', href: '/journal/memories', icon: Sparkles },
        { label: 'Integrations', href: '/integrations', icon: Plug },
        { label: 'Settings', href: '/settings', icon: Settings }
      ]
    }
  ];

  const emotionPresets = [
    'Calm',
    'Focused',
    'Grateful',
    'Energized',
    'Content',
    'Hopeful',
    'Creative',
    'Proud',
    'Relieved',
    'Overwhelmed',
    'Anxious',
    'Tired',
    'Restless',
    'Irritable',
    'Lonely'
  ];

  const primaryTabs = $derived([
    { label: 'Tasks', href: '/tasks', badge: 0, urgent: false },
    { label: 'Notes', href: '/notes', badge: 0, urgent: false },
    { label: 'Habits', href: '/habits', badge: workspace.pendingHabitsCount, urgent: false },
    { label: 'Journal', href: '/journal', badge: 0, urgent: false },
    {
      label:
        workspace.overduePeopleCount > 0
          ? `${workspace.overduePeopleCount} Relationship${workspace.overduePeopleCount > 1 ? 's' : ''}`
          : 'People',
      href: '/people',
      badge: workspace.overduePeopleCount,
      urgent: workspace.overduePeopleCount > 0
    }
  ]);

  /**
  - @author arefin
  - @description Filters a group of sidebar tiles using the live quick search query
  */
  function filterTiles(items: NavTile[]): NavTile[] {
    const q = workspace.sidebarQuery.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => item.label.toLowerCase().includes(q));
  }

  /**
  - @author arefin
  - @description Navigates to a tile route and closes the drawer on mobile or tablet viewports
  */
  async function navigateTile(href: string): Promise<void> {
    await goto(href);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      workspace.sidebarOpen = false;
    }
  }

  onMount(() => {
    const cleanup = workspace.init();
    const onKeydown = (event: KeyboardEvent) => workspace.handleGlobalKeydown(event);
    window.addEventListener('keydown', onKeydown);
    return () => {
      cleanup();
      window.removeEventListener('keydown', onKeydown);
    };
  });
</script>

<div class="min-h-screen bg-background text-foreground">
  <header class="sticky top-0 z-30 flex h-12 w-full items-center justify-between border-b border-border bg-card/90 px-3 backdrop-blur-md">
    <div class="flex items-center gap-2">
      <button
        type="button"
        onclick={() => workspace.toggleSidebar()}
        class="flex h-9 items-center gap-2.5 rounded-lg border border-border bg-background px-2.5 text-sm font-semibold tracking-tight text-foreground transition-colors hover:bg-accent"
        aria-label="Toggle navigation sidebar"
      >
        <span class="flex size-6 items-center justify-center rounded-md bg-primary text-xs font-bold text-primary-foreground">
          L
        </span>
        <span class="hidden sm:inline">LifeTask</span>
        {#if workspace.sidebarOpen}
          <PanelLeftClose class="size-4 text-muted-foreground" />
        {:else}
          <PanelLeftOpen class="size-4 text-muted-foreground" />
        {/if}
      </button>

      <nav class="hidden items-center gap-1 md:flex" aria-label="Primary modules">
        {#each primaryTabs as tab}
          {@const active = page.url.pathname === tab.href}
          <a
            href={tab.href}
            class="inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors {active
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:bg-accent hover:text-foreground'}"
          >
            <span>{tab.label}</span>
            {#if tab.badge > 0}
              <span
                class="inline-flex min-w-4 items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold {tab.urgent
                  ? 'bg-destructive text-destructive-foreground'
                  : active
                    ? 'bg-primary-foreground/20 text-primary-foreground'
                    : 'bg-muted text-foreground'}"
              >
                {tab.badge}
              </span>
            {/if}
          </a>
        {/each}
      </nav>
    </div>

    <div class="flex items-center gap-1.5">
      {#if workspace.activeFocus}
        <div class="flex items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
          <Timer class="size-3.5 animate-pulse" />
          <span class="tabular-nums">{workspace.formatTimer(workspace.secondsRemaining)}</span>
          <button
            type="button"
            onclick={() => workspace.completeFocus()}
            class="rounded p-0.5 hover:bg-primary/20"
            aria-label="Complete focus session"
          >
            <Check class="size-3.5" />
          </button>
          <button
            type="button"
            onclick={() => workspace.cancelFocus()}
            class="rounded p-0.5 hover:bg-destructive/20 hover:text-destructive"
            aria-label="Cancel focus session"
          >
            <X class="size-3.5" />
          </button>
        </div>
      {/if}

      <button
        type="button"
        onclick={() => (workspace.moodSheetOpen = true)}
        class="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        title="Log daily mood (M)"
      >
        <Smile class="size-4" />
        <span class="hidden lg:inline">Mood</span>
      </button>

      <button
        type="button"
        onclick={() => (workspace.quickNoteOpen = true)}
        class="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        title="Quick Note scratchpad"
      >
        <StickyNote class="size-4" />
        <span class="hidden lg:inline">Quick Note</span>
      </button>

      <button
        type="button"
        onclick={() => (workspace.globalSearchOpen = true)}
        class="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        title="Global Search (Ctrl+K)"
      >
        <Search class="size-3.5" />
        <span class="hidden sm:inline">Search</span>
        <kbd class="hidden rounded bg-muted px-1 py-0.5 text-[10px] font-semibold lg:inline">Ctrl+K</kbd>
      </button>

      <button
        type="button"
        onclick={toggleMode}
        class="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        aria-label="Toggle appearance"
      >
        {#if mode.current === 'dark'}
          <Sun class="size-4" />
        {:else}
          <Moon class="size-4" />
        {/if}
      </button>

      <a
        href="/settings"
        class="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        aria-label="Settings"
      >
        <Settings class="size-4" />
      </a>

      {#if vault.record}
        <button class="text-xs text-primary" type="button" onclick={lock}>Lock</button>
      {/if}
      <button
        type="button"
        onclick={() => workspace.signOut()}
        class="inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/15 hover:text-destructive"
        aria-label="Sign out"
      >
        <LogOut class="size-4" />
      </button>
    </div>
  </header>

  <div class="flex min-h-[calc(100vh-3rem)] w-full">
    {#if workspace.sidebarOpen}
      <button
        type="button"
        class="fixed inset-0 top-12 z-20 bg-black/50 lg:hidden"
        onclick={() => (workspace.sidebarOpen = false)}
        aria-label="Close navigation overlay"
      ></button>

      <aside
        class="fixed inset-y-12 left-0 z-20 flex w-[23rem] max-w-[90vw] shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground lg:sticky lg:top-12 lg:h-[calc(100vh-3rem)]"
      >
        <div class="border-b border-sidebar-border p-3">
          <div class="relative">
            <Search class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              bind:value={workspace.sidebarQuery}
              placeholder="Quick search modules..."
              class="h-9 bg-background pl-9 text-xs"
            />
          </div>
        </div>

        <div class="flex-1 overflow-y-auto px-3 py-2">
          <Accordion.Root bind:value={workspace.expandedGroups}>
            {#each navGroups as group}
              {@const tiles = filterTiles(group.items)}
              {#if tiles.length > 0}
                <Accordion.Item value={group.id}>
                  <Accordion.Trigger>{group.name}</Accordion.Trigger>
                  <Accordion.Content>
                    <div class="grid grid-cols-3 gap-2">
                      {#each tiles as tile}
                        {@const active = page.url.pathname === tile.href}
                        {@const TileIcon = tile.icon}
                        <button
                          type="button"
                          onclick={() => navigateTile(tile.href)}
                          class="flex aspect-square flex-col items-center justify-center gap-2 rounded-xl border p-2 text-center transition-all {active
                            ? 'border-primary/50 bg-primary/15 text-primary shadow-xs'
                            : 'border-border/70 bg-card/60 text-muted-foreground hover:border-border hover:bg-accent hover:text-foreground'}"
                        >
                          <TileIcon class="size-5 shrink-0" />
                          <span class="line-clamp-1 text-[11px] font-medium leading-tight">{tile.label}</span>
                        </button>
                      {/each}
                    </div>
                  </Accordion.Content>
                </Accordion.Item>
              {/if}
            {/each}
          </Accordion.Root>
        </div>

        <div class="flex items-center justify-between border-t border-sidebar-border px-4 py-2.5 text-[11px] text-muted-foreground">
          <span class="inline-flex items-center gap-1.5 font-medium text-success">
            <ShieldCheck class="size-3.5" />
            LIFETASK
          </span>
          <span class="font-mono text-[10px]">v0.1</span>
        </div>
      </aside>
    {/if}

    <main class="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
      {@render children()}
    </main>
  </div>
</div>

<Sheet.Root bind:open={workspace.quickNoteOpen}>
  <Sheet.Content>
    <Sheet.Header>
      <Sheet.Title>Quick Note</Sheet.Title>
      <Sheet.Description>{workspace.quickNoteStatus}</Sheet.Description>
    </Sheet.Header>
    <div class="flex flex-1 flex-col gap-4 overflow-y-auto px-6 py-5">
      <Textarea
        disabled={workspace.quickNoteStatus === 'Loading…'}
        value={workspace.quickNoteContent}
        oninput={(event) => workspace.scheduleQuickNoteSave(event.currentTarget.value)}
        placeholder="Capture stray thoughts, meeting notes, or a cross-device clipboard snippet..."
        class="min-h-80 flex-1 resize-none font-sans text-sm leading-relaxed"
      />
    </div>
    <Sheet.Footer class="justify-between">
      <div class="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={workspace.quickNoteSaving}
          onclick={() => workspace.promoteQuickNote('note')}
        >
          Promote to Note
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={workspace.quickNoteSaving}
          onclick={() => workspace.promoteQuickNote('journal')}
        >
          Promote to Journal
        </Button>
      </div>
      <Button type="button" onclick={() => (workspace.quickNoteOpen = false)}>Done</Button>
    </Sheet.Footer>
  </Sheet.Content>
</Sheet.Root>

<Sheet.Root bind:open={workspace.globalSearchOpen}>
  <Sheet.Content>
    <Sheet.Header>
      <Sheet.Title>Global Search</Sheet.Title>
      <Sheet.Description>Search across tasks, notes, journal entries, and relationships.</Sheet.Description>
    </Sheet.Header>
    <div class="flex flex-1 flex-col gap-4 overflow-y-auto px-6 py-5">
      <div class="relative">
        <Search class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={workspace.globalQuery}
          oninput={(event) => workspace.runGlobalSearch(event.currentTarget.value)}
          placeholder="Type to search your workspace..."
          class="pl-9"
        />
      </div>

      {#if workspace.globalSearchBusy}
        <div class="flex items-center gap-2 py-6 text-sm text-muted-foreground">
          <LoaderCircle class="size-4 animate-spin" />
          Searching workspace...
        </div>
      {:else if workspace.globalQuery.trim() && workspace.globalResults.length === 0}
        <p class="py-6 text-center text-sm text-muted-foreground">No matching items found.</p>
      {:else}
        <div class="flex flex-col gap-2">
          {#each workspace.globalResults as item (item.id)}
            <button
              type="button"
              onclick={() => {
                workspace.globalSearchOpen = false;
                goto(item.href);
              }}
              class="flex items-center justify-between rounded-xl border border-border bg-background px-4 py-3 text-left transition-colors hover:bg-accent"
            >
              <span class="truncate text-sm font-medium text-foreground">{item.title}</span>
              <Badge variant="secondary">{item.type}</Badge>
            </button>
          {/each}
        </div>
      {/if}
    </div>
  </Sheet.Content>
</Sheet.Root>

<FormSheet
  bind:open={workspace.moodSheetOpen}
  title="Daily Mood & Well-Being"
  description="Record today's unified Mood, Energy, Stress, and Emotion snapshot."
  submitLabel="Save Check-in"
  submitting={workspace.moodSaving}
  onSubmit={(event) => workspace.submitDailyMood(event)}
>
  <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
    <div class="flex flex-col gap-2">
      <Label for="mood-score">Mood (1-5)</Label>
      <Input id="mood-score" type="number" min="1" max="5" bind:value={workspace.moodScore} />
    </div>
    <div class="flex flex-col gap-2">
      <Label for="energy-score">Energy (1-5)</Label>
      <Input id="energy-score" type="number" min="1" max="5" bind:value={workspace.energyScore} />
    </div>
    <div class="flex flex-col gap-2">
      <Label for="stress-score">Overwhelm / Stress (1-5)</Label>
      <Input id="stress-score" type="number" min="1" max="5" bind:value={workspace.stressScore} />
    </div>
  </div>

  <div class="flex flex-col gap-2">
    <Label>Emotions</Label>
    <div class="flex flex-wrap gap-2">
      {#each emotionPresets as emotion}
        {@const selected = workspace.moodEmotions.includes(emotion)}
        <button
          type="button"
          onclick={() => workspace.toggleMoodEmotion(emotion)}
          class="rounded-full border px-3 py-1 text-xs font-medium transition-colors {selected
            ? 'border-primary bg-primary text-primary-foreground'
            : 'border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground'}"
        >
          {emotion}
        </button>
      {/each}
    </div>
  </div>

  <div class="flex flex-col gap-2">
    <Label for="mood-note">Reflection Note</Label>
    <Textarea id="mood-note" bind:value={workspace.moodNote} placeholder="What shaped your energy or mood today?" />
  </div>
</FormSheet>
