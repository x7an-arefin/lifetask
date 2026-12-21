<script lang="ts">
  import type { Component, Snippet } from 'svelte';
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { LayoutGroup, MotionButton, MotionDiv } from '@humanspeak/svelte-motion';
  import { mode, toggleMode } from 'mode-watcher';
  import Archive from '@lucide/svelte/icons/archive';
  import BookOpen from '@lucide/svelte/icons/book-open';
  import CalendarDays from '@lucide/svelte/icons/calendar-days';
  import Check from '@lucide/svelte/icons/check';
  import CheckSquare from '@lucide/svelte/icons/check-square';
  import Compass from '@lucide/svelte/icons/compass';
  import FileText from '@lucide/svelte/icons/file-text';
  import Flame from '@lucide/svelte/icons/flame';
  import FolderKanban from '@lucide/svelte/icons/folder-kanban';
  import Layers from '@lucide/svelte/icons/layers';
  import LayoutTemplate from '@lucide/svelte/icons/layout-template';
  import Lock from '@lucide/svelte/icons/lock';
  import LogOut from '@lucide/svelte/icons/log-out';
  import Moon from '@lucide/svelte/icons/moon';
  import PanelLeftClose from '@lucide/svelte/icons/panel-left-close';
  import PanelLeftOpen from '@lucide/svelte/icons/panel-left-open';
  import Plug from '@lucide/svelte/icons/plug';
  import PartyPopper from 'pulsoicon-svelte/icons/party-popper';
  import Search from '@lucide/svelte/icons/search';
  import Settings from '@lucide/svelte/icons/settings';
  import ShieldCheck from '@lucide/svelte/icons/shield-check';
  import Smile from '@lucide/svelte/icons/smile';
  import Sparkles from '@lucide/svelte/icons/sparkles';
  import StickyNote from '@lucide/svelte/icons/sticky-note';
  import Sun from '@lucide/svelte/icons/sun';
  import Target from '@lucide/svelte/icons/target';
  import Timer from '@lucide/svelte/icons/timer';
  import Users from '@lucide/svelte/icons/users';
  import X from '@lucide/svelte/icons/x';
  import { WorkspaceService, setWorkspaceService } from '@core/services/workspace.service.svelte';
  import { lock, vault } from '@core/vault/vault.svelte';
  import { ProgressRing } from '@shared/charts';
  import FormSheet from '@shared/components/FormSheet.svelte';
  import MoodReactionHero from '@shared/components/MoodReactionHero.svelte';
  import MoodScalePicker from '@shared/components/MoodScalePicker.svelte';
  import { EMOTION_REACTIONS } from '@shared/components/mood-reactions';
  import { RichTextEditor } from '@shared/editor';
  import { EASE, SPRINGS } from '@shared/motion';
  import * as Accordion from '@shared/ui/accordion';
  import { Button } from '@shared/ui/button';
  import { Input } from '@shared/ui/input';
  import { Label } from '@shared/ui/label';
  import * as Sheet from '@shared/ui/sheet';
  import CommandPalette from './CommandPalette.svelte';

  let { children }: { children: Snippet } = $props();

  const workspace = setWorkspaceService(new WorkspaceService());

  interface NavItem {
    label: string;
    href: string;
    icon: Component<{ class?: string }>;
    badge?: number;
    urgent?: boolean;
  }

  interface NavGroup {
    id: string;
    name: string;
    items: NavItem[];
  }

  const navGroups = $derived<NavGroup[]>([
    {
      id: 'everyday',
      name: 'Everyday',
      items: [
        { label: 'Today', href: '/today', icon: Compass },
        {
          label: 'Tasks',
          href: '/tasks',
          icon: CheckSquare,
          badge: workspace.justCameUpTasksCount
        },
        { label: 'Calendar', href: '/calendar', icon: CalendarDays },
        {
          label: 'Habits',
          href: '/habits',
          icon: Flame,
          badge: workspace.pendingHabitsCount
        },
        { label: 'Notes', href: '/notes', icon: FileText },
        { label: 'Journal', href: '/journal', icon: BookOpen }
      ]
    },
    {
      id: 'workspace',
      name: 'Reflection & Space',
      items: [
        {
          label: 'People',
          href: '/people',
          icon: Users,
          badge: workspace.overduePeopleCount,
          urgent: workspace.overduePeopleCount > 0
        },
        { label: 'Mood', href: '/mood', icon: Smile },
        { label: 'Quick Note', href: '/quick-note', icon: StickyNote },
        { label: 'Logbook', href: '/logbook', icon: Archive },
        { label: 'Areas', href: '/areas', icon: Layers },
        { label: 'Goals', href: '/goals', icon: Target }
      ]
    },
    {
      id: 'system',
      name: 'Library & System',
      items: [
        { label: 'Notebooks', href: '/notebooks', icon: FolderKanban },
        { label: 'Templates', href: '/journal/templates', icon: LayoutTemplate },
        { label: 'Memories', href: '/journal/memories', icon: Sparkles },
        { label: 'Integrations', href: '/integrations', icon: Plug },
        { label: 'Settings', href: '/settings', icon: Settings }
      ]
    }
  ]);

  const hasSidebarFilter = $derived(workspace.sidebarQuery.trim().length > 0);

  const visibleNavGroups = $derived.by(() => {
    const q = workspace.sidebarQuery.trim().toLowerCase();
    if (!q) return navGroups;
    return navGroups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => item.label.toLowerCase().includes(q))
      }))
      .filter((group) => group.items.length > 0);
  });

  const activeAccordionGroups = $derived(
    hasSidebarFilter ? visibleNavGroups.map((group) => group.id) : workspace.expandedGroups
  );

  const groundedEmotions = EMOTION_REACTIONS.filter((item) => item.group === 'grounded');
  const tenseEmotions = EMOTION_REACTIONS.filter((item) => item.group === 'tense');

  const primaryTabs = $derived([
    { label: 'Today', href: '/today', badge: workspace.justCameUpTasksCount, urgent: false },
    { label: 'Tasks', href: '/tasks', badge: 0, urgent: false },
    { label: 'Notes', href: '/notes', badge: 0, urgent: false },
    { label: 'Habits', href: '/habits', badge: workspace.pendingHabitsCount, urgent: false },
    { label: 'Journal', href: '/journal', badge: 0, urgent: false },
    {
      label: 'People',
      href: '/people',
      badge: workspace.overduePeopleCount,
      urgent: workspace.overduePeopleCount > 0
    }
  ]);

  const mobileDockTabs = $derived([
    { label: 'Today', href: '/today', icon: Compass },
    { label: 'Tasks', href: '/tasks', icon: CheckSquare },
    { label: 'Habits', href: '/habits', icon: Flame },
    { label: 'Notes', href: '/notes', icon: FileText },
    { label: 'Mood', href: '/mood', icon: Smile }
  ]);

  const focusPercent = $derived.by(() => {
    if (!workspace.activeFocus) return 0;
    const total = Math.max(1, workspace.activeFocus.durationMinutes * 60);
    return Math.round(((total - workspace.secondsRemaining) / total) * 100);
  });

  /**
  - @author arefin
  - @description Navigates to a selected route and automatically closes the drawer on compact viewports
  */
  async function navigateItem(href: string): Promise<void> {
    await goto(href);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      workspace.sidebarOpen = false;
    }
  }

  /**
  - @author arefin
  - @description Synchronizes user-toggled accordion state outside live sidebar search filtering
  */
  function handleAccordionChange(next: string[]): void {
    if (!hasSidebarFilter) {
      workspace.expandedGroups = next;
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

<div class="min-h-screen overflow-x-clip bg-background text-foreground">
  <header class="sticky top-0 z-30 flex h-14 w-full items-center justify-between gap-1.5 border-b border-border bg-card/95 px-2.5 backdrop-blur-md sm:gap-3 sm:px-4">
    <div class="flex min-w-0 shrink-0 items-center gap-2 sm:gap-3">
      <button
        type="button"
        onclick={() => workspace.toggleSidebar()}
        aria-expanded={workspace.sidebarOpen}
        aria-label="Toggle navigation sidebar"
        class="flex h-10 min-w-[44px] shrink-0 items-center gap-2 rounded-xl border border-border bg-background px-2.5 text-sm font-semibold tracking-tight text-foreground shadow-xs transition-colors hover:border-primary/40 hover:bg-accent sm:px-3"
      >
        <span class="flex size-6 shrink-0 items-center justify-center rounded-lg bg-primary text-xs font-bold text-primary-foreground">
          L
        </span>
        <span class="hidden sm:inline">LifeTask</span>
        {#if workspace.sidebarOpen}
          <PanelLeftClose class="size-4 text-muted-foreground" />
        {:else}
          <PanelLeftOpen class="size-4 text-muted-foreground" />
        {/if}
      </button>

      <LayoutGroup id="header-primary-nav">
        <nav class="hidden items-center gap-1 lg:flex" aria-label="Primary modules">
          {#each primaryTabs as tab}
            {@const active = page.url.pathname === tab.href}
            <a
              href={tab.href}
              class="relative inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium transition-colors {active
                ? 'text-primary-foreground'
                : 'text-muted-foreground hover:bg-accent hover:text-foreground'}"
            >
              {#if active}
                <MotionDiv
                  layoutId="header-tab-pill"
                  transition={SPRINGS.snappy}
                  class="absolute inset-0 rounded-lg bg-primary shadow-xs"
                />
              {/if}
              <span class="relative z-10 inline-flex items-center gap-1.5">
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
              </span>
            </a>
          {/each}
        </nav>
      </LayoutGroup>
    </div>

    <div class="flex min-w-0 items-center gap-1 sm:gap-1.5">
      {#if workspace.activeFocus}
        <div class="flex shrink-0 items-center gap-0.5 rounded-lg border border-primary/40 bg-primary/10 px-1.5 py-1 text-[11px] font-semibold text-primary sm:gap-1 sm:px-2 sm:text-xs">
          <button
            type="button"
            onclick={() => (workspace.focusOverlayOpen = true)}
            class="inline-flex items-center gap-1 hover:underline sm:gap-1.5"
            title="Expand focus timer"
          >
            <Timer class="size-3.5 animate-pulse" />
            <span class="tabular-nums">{workspace.formatTimer(workspace.secondsRemaining)}</span>
            {#if workspace.activeFocusTitle}
              <span class="hidden max-w-28 truncate font-normal text-foreground xl:inline">
                · {workspace.activeFocusTitle}
              </span>
            {/if}
          </button>
          <button
            type="button"
            onclick={() => workspace.completeFocus()}
            class="rounded p-0.5 hover:bg-primary/20 sm:p-1"
            aria-label="Complete focus session"
          >
            <Check class="size-3.5" />
          </button>
          <button
            type="button"
            onclick={() => workspace.cancelFocus()}
            class="rounded p-0.5 hover:bg-destructive/20 hover:text-destructive sm:p-1"
            aria-label="Cancel focus session"
          >
            <X class="size-3.5" />
          </button>
        </div>
      {/if}

      <button
        type="button"
        onclick={() => workspace.openMoodSheet()}
        class="inline-flex size-9 items-center justify-center gap-1.5 rounded-lg text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground xl:h-9 xl:w-auto xl:px-2.5"
        title="Log daily mood (M)"
        aria-label="Log daily mood (M)"
      >
        <Smile class="size-4" />
        <span class="hidden xl:inline">Mood</span>
      </button>

      <button
        type="button"
        onclick={() => (workspace.quickNoteOpen = true)}
        class="inline-flex size-9 items-center justify-center gap-1.5 rounded-lg text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground xl:h-9 xl:w-auto xl:px-2.5"
        title="Quick Note scratchpad"
        aria-label="Quick Note scratchpad"
      >
        <StickyNote class="size-4" />
        <span class="hidden xl:inline">Quick Note</span>
      </button>

      <button
        type="button"
        onclick={() => (workspace.globalSearchOpen = true)}
        class="inline-flex size-9 items-center justify-center gap-1.5 rounded-lg border border-border bg-background text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground sm:h-9 sm:w-auto sm:px-2.5"
        title="Global Search (Ctrl+K)"
        aria-label="Global Search (Ctrl+K)"
      >
        <Search class="size-3.5" />
        <span class="hidden sm:inline">Search</span>
        <kbd class="hidden rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold xl:inline">Ctrl+K</kbd>
      </button>

      <button
        type="button"
        onclick={toggleMode}
        class="hidden size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground sm:inline-flex"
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
        class="inline-flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        aria-label="Settings"
      >
        <Settings class="size-4" />
      </a>

      {#if vault.record}
        <button
          class="inline-flex h-9 items-center gap-1 rounded-lg border border-primary/30 bg-primary/10 px-2 text-xs font-medium text-primary hover:bg-primary/20 sm:px-2.5"
          type="button"
          onclick={lock}
          aria-label="Lock"
          title="Lock vault"
        >
          <Lock class="size-3.5" />
          <span class="hidden sm:inline">Lock</span>
        </button>
      {/if}

      <button
        type="button"
        onclick={() => workspace.signOut()}
        class="inline-flex size-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/15 hover:text-destructive"
        aria-label="Sign out"
      >
        <LogOut class="size-4" />
      </button>
    </div>
  </header>

  <div class="flex min-h-[calc(100vh-3.5rem)] w-full">
    {#if workspace.sidebarOpen}
      <button
        type="button"
        class="fixed inset-x-0 top-14 bottom-0 z-40 bg-black/55 backdrop-blur-xs lg:hidden"
        onclick={() => (workspace.sidebarOpen = false)}
        aria-label="Close navigation overlay"
      ></button>
    {/if}

    <aside
      aria-label="Module navigation"
      aria-hidden={!workspace.sidebarOpen}
      class="fixed top-14 bottom-0 left-0 z-40 shrink-0 overflow-hidden border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width,transform,opacity] duration-200 lg:sticky lg:top-14 lg:z-20 lg:h-[calc(100vh-3.5rem)] lg:self-start {workspace.sidebarOpen
        ? 'w-[23rem] max-w-[90vw] translate-x-0 opacity-100 lg:w-[23rem]'
        : 'invisible w-[23rem] max-w-[90vw] -translate-x-full pointer-events-none opacity-0 lg:w-0 lg:translate-x-0 lg:border-r-0'}"
    >
      <div class="flex h-full w-[23rem] max-w-[90vw] flex-col">
        <div class="shrink-0 border-b border-sidebar-border p-3.5">
          <div class="relative">
            <Search class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              bind:value={workspace.sidebarQuery}
              placeholder="Quick search modules..."
              aria-label="Quick search modules"
              size="sm"
              class="bg-background pl-9 pr-8 text-xs"
            />
            {#if workspace.sidebarQuery}
              <button
                type="button"
                onclick={() => (workspace.sidebarQuery = '')}
                aria-label="Clear sidebar search"
                class="absolute right-2 top-1/2 flex size-5 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <X class="size-3.5" />
              </button>
            {/if}
          </div>
        </div>

        <div class="min-h-0 flex-1 overflow-y-auto px-3.5 py-2.5">
          {#if visibleNavGroups.length === 0}
            <div class="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border/70 px-4 py-8 text-center">
              <p class="text-xs font-medium text-foreground">No matching modules</p>
              <p class="text-[11px] text-muted-foreground">Try searching Tasks, Habits, Notes, or Settings.</p>
            </div>
          {:else}
            <Accordion.Root value={activeAccordionGroups} onValueChange={handleAccordionChange}>
              {#each visibleNavGroups as group (group.id)}
                <Accordion.Item value={group.id}>
                  <Accordion.Trigger class="py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    <span>{group.name}</span>
                  </Accordion.Trigger>
                  <Accordion.Content>
                    <div class="grid grid-cols-3 gap-2 pb-1">
                      {#each group.items as item (item.href)}
                        {@const active = page.url.pathname === item.href}
                        {@const Icon = item.icon}
                        <MotionButton
                          type="button"
                          whileHover={{ y: -2 }}
                          whileTap={{ scale: 0.95 }}
                          transition={SPRINGS.snappy}
                          onclick={() => navigateItem(item.href)}
                          class="group relative flex aspect-square min-h-[78px] flex-col items-center justify-center gap-1.5 rounded-xl border p-2 text-center transition-colors {active
                            ? 'border-primary bg-primary/15 text-primary shadow-xs ring-1 ring-primary/30'
                            : 'border-border/70 bg-background/60 text-muted-foreground hover:border-primary/40 hover:bg-accent hover:text-foreground'}"
                        >
                          {#if item.badge && item.badge > 0}
                            <span
                              class="absolute right-1.5 top-1.5 inline-flex min-w-4 items-center justify-center rounded-full px-1 py-0.5 text-[10px] font-bold leading-none {item.urgent
                                ? 'bg-destructive text-destructive-foreground'
                                : active
                                  ? 'bg-primary text-primary-foreground'
                                  : 'bg-muted text-foreground'}"
                            >
                              {item.badge}
                            </span>
                          {/if}
                          <div
                            class="flex size-8 items-center justify-center rounded-lg transition-colors {active
                              ? 'bg-primary text-primary-foreground'
                              : 'bg-muted/70 text-foreground group-hover:bg-primary/15 group-hover:text-primary'}"
                          >
                            <Icon class="size-4 shrink-0" />
                          </div>
                          <span class="w-full truncate text-[11px] font-medium leading-tight">
                            {item.label}
                          </span>
                        </MotionButton>
                      {/each}
                    </div>
                  </Accordion.Content>
                </Accordion.Item>
              {/each}
            </Accordion.Root>
          {/if}
        </div>

        <div class="flex shrink-0 items-center justify-between border-t border-sidebar-border px-3.5 py-2.5 text-[11px] text-muted-foreground">
          <span class="inline-flex items-center gap-1.5 font-medium text-success">
            <ShieldCheck class="size-3.5" />
            {vault.record ? 'E2EE Vault Active' : 'LIFETASK'}
          </span>
          <span class="rounded border border-border bg-background px-1.5 py-0.5 text-[10px] font-medium">
            {hasSidebarFilter ? 'Filtered' : `${visibleNavGroups.reduce((n, g) => n + g.items.length, 0)} modules`}
          </span>
        </div>
      </div>
    </aside>

    <main class="min-w-0 flex-1 px-4 py-6 pb-24 transition-all duration-200 sm:px-6 lg:px-8 lg:pb-8">
      {#key page.url.pathname}
        <MotionDiv
          initial={{ opacity: 0.9, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: EASE.out }}
        >
          {@render children()}
        </MotionDiv>
      {/key}
    </main>
  </div>

  <LayoutGroup id="mobile-bottom-dock">
    <nav
      class="fixed inset-x-0 bottom-0 z-30 grid h-16 grid-cols-5 border-t border-border bg-card/95 backdrop-blur-md lg:hidden"
      aria-label="Mobile quick navigation"
    >
      {#each mobileDockTabs as tab (tab.href)}
        {@const active = page.url.pathname === tab.href}
        {@const Icon = tab.icon}
        <a
          href={tab.href}
          class="relative flex min-h-[44px] flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors {active
            ? 'text-primary'
            : 'text-muted-foreground hover:text-foreground'}"
        >
          {#if active}
            <MotionDiv
              layoutId="dock-active-bar"
              transition={SPRINGS.snappy}
              class="absolute top-0 h-0.5 w-8 rounded-full bg-primary"
            />
          {/if}
          <Icon class="size-4" />
          <span>{tab.label}</span>
        </a>
      {/each}
    </nav>
  </LayoutGroup>
</div>

<CommandPalette />

<Sheet.Root bind:open={workspace.focusOverlayOpen}>
  <Sheet.Content>
    <Sheet.Header>
      <Sheet.Title>Deep Focus Session</Sheet.Title>
      <Sheet.Description>
        {workspace.activeFocusTitle || 'Stay centered on your current commitment.'}
      </Sheet.Description>
    </Sheet.Header>
    {#if workspace.activeFocus}
      <div class="flex min-h-0 flex-1 flex-col items-center justify-center gap-5 overflow-y-auto px-6 py-8">
        <ProgressRing
          value={focusPercent}
          size={168}
          strokeWidth={10}
          label={workspace.formatTimer(workspace.secondsRemaining)}
        />
        {#if focusPercent >= 100}
          <MotionDiv
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={SPRINGS.pop}
            class="inline-flex items-center gap-2 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-400"
          >
            <PartyPopper size={16} solid={true} play={true} />
            Interval complete — great focus
          </MotionDiv>
        {/if}
        <div class="space-y-1 text-center">
          <p class="text-sm font-medium text-foreground">
            {workspace.activeFocus.durationMinutes} minute deep-focus interval
          </p>
          <p class="text-xs text-muted-foreground">
            Stay anchored in your workspace — finish or cancel right from this drawer.
          </p>
        </div>
      </div>
      <Sheet.Footer class="justify-between gap-2">
        <Button type="button" variant="outline" class="min-h-10" onclick={() => workspace.cancelFocus()}>
          Cancel Session
        </Button>
        <Button type="button" class="min-h-10" onclick={() => workspace.completeFocus()}>
          <Check class="size-4" />
          Complete Focus
        </Button>
      </Sheet.Footer>
    {/if}
  </Sheet.Content>
</Sheet.Root>

<Sheet.Root bind:open={workspace.quickNoteOpen}>
  <Sheet.Content>
    <Sheet.Header>
      <Sheet.Title>Quick Note</Sheet.Title>
      <Sheet.Description>{workspace.quickNoteStatus}</Sheet.Description>
    </Sheet.Header>
    <div class="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 py-5">
      <RichTextEditor
        variant="compact"
        value={workspace.quickNoteContent}
        placeholder="Capture stray thoughts, meeting notes, or Markdown snippets..."
        minHeightClass="min-h-80"
        onChange={(md) => workspace.scheduleQuickNoteSave(md)}
      />
    </div>
    <Sheet.Footer class="justify-between gap-2">
      <div class="flex flex-wrap items-center gap-2">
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
      <Button type="button" class="min-h-10" onclick={() => (workspace.quickNoteOpen = false)}>Done</Button>
    </Sheet.Footer>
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
  <MoodReactionHero
    moodScore={workspace.moodScore}
    energyScore={workspace.energyScore}
    stressScore={workspace.stressScore}
    emotions={workspace.moodEmotions}
  />

  <div class="flex flex-col gap-4 rounded-xl border border-border/70 bg-background/50 p-4">
    <p class="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Daily Scales</p>
    <div class="flex flex-col gap-2">
      <Label for="mood-score">Mood (1-5)</Label>
      <MoodScalePicker id="mood-score" kind="mood" bind:value={workspace.moodScore} />
    </div>
    <div class="flex flex-col gap-2">
      <Label for="energy-score">Energy (1-5)</Label>
      <MoodScalePicker id="energy-score" kind="energy" bind:value={workspace.energyScore} />
    </div>
    <div class="flex flex-col gap-2">
      <Label for="stress-score">Overwhelm / Stress (1-5)</Label>
      <MoodScalePicker id="stress-score" kind="stress" bind:value={workspace.stressScore} />
    </div>
  </div>

  <div class="flex flex-col gap-3 rounded-xl border border-border/70 bg-background/50 p-4">
    <Label>Emotions</Label>
    <div class="space-y-2">
      <p class="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        Grounded & Uplifted
      </p>
      <div class="flex flex-wrap gap-2">
        {#each groundedEmotions as item (item.label)}
          {@const selected = workspace.moodEmotions.includes(item.label)}
          {@const EmojiIcon = item.icon}
          <MotionButton
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.93 }}
            transition={SPRINGS.snappy}
            onclick={() => workspace.toggleMoodEmotion(item.label)}
            class="inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors {selected
              ? 'border-primary bg-primary text-primary-foreground shadow-xs'
              : 'border-border bg-background text-muted-foreground hover:border-primary/40 hover:bg-accent hover:text-foreground'}"
          >
            <EmojiIcon size={16} solid={selected} play={selected} />
            <span>{item.label}</span>
          </MotionButton>
        {/each}
      </div>
    </div>

    <div class="space-y-2 border-t border-border/60 pt-2.5">
      <p class="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        Tense & Depleted
      </p>
      <div class="flex flex-wrap gap-2">
        {#each tenseEmotions as item (item.label)}
          {@const selected = workspace.moodEmotions.includes(item.label)}
          {@const EmojiIcon = item.icon}
          <MotionButton
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.93 }}
            transition={SPRINGS.snappy}
            onclick={() => workspace.toggleMoodEmotion(item.label)}
            class="inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors {selected
              ? 'border-destructive bg-destructive text-destructive-foreground shadow-xs'
              : 'border-border bg-background text-muted-foreground hover:border-destructive/40 hover:bg-accent hover:text-foreground'}"
          >
            <EmojiIcon size={16} solid={selected} play={selected} />
            <span>{item.label}</span>
          </MotionButton>
        {/each}
      </div>
    </div>
  </div>

  <div class="flex flex-col gap-2 rounded-xl border border-border/70 bg-background/50 p-4">
    <Label for="mood-note">Reflection Note</Label>
    <RichTextEditor
      id="mood-note"
      variant="compact"
      serif={true}
      bind:value={workspace.moodNote}
      placeholder="What shaped your energy or mood today?"
      minHeightClass="min-h-28"
    />
  </div>
</FormSheet>
