<script lang="ts">
  import type { Component } from 'svelte';
  import Check from '@lucide/svelte/icons/check';
  import CalendarDays from '@lucide/svelte/icons/calendar-days';
  import Flame from '@lucide/svelte/icons/flame';
  import BookOpen from '@lucide/svelte/icons/book-open';
  import NotebookPen from '@lucide/svelte/icons/notebook-pen';
  import UsersRound from '@lucide/svelte/icons/users-round';
  import Heart from '@lucide/svelte/icons/heart';
  import StickyNote from '@lucide/svelte/icons/sticky-note';
  import BookMarked from '@lucide/svelte/icons/book-marked';
  import Map from '@lucide/svelte/icons/map';
  import Target from '@lucide/svelte/icons/target';
  import FileText from '@lucide/svelte/icons/file-text';
  import Sparkles from '@lucide/svelte/icons/sparkles';
  import Plug from '@lucide/svelte/icons/plug';
  import Settings from '@lucide/svelte/icons/settings';
  import Search from '@lucide/svelte/icons/search';
  import X from '@lucide/svelte/icons/x';
  import Menu from '@lucide/svelte/icons/menu';
  import Clock from '@lucide/svelte/icons/clock';
  import Plus from '@lucide/svelte/icons/plus';
  import RefreshCw from '@lucide/svelte/icons/refresh-cw';
  import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
  import Play from '@lucide/svelte/icons/play';
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import ShieldAlert from '@lucide/svelte/icons/shield-alert';
  import ChevronLeft from '@lucide/svelte/icons/chevron-left';
  import ChevronRight from '@lucide/svelte/icons/chevron-right';
  import Circle from '@lucide/svelte/icons/circle';
  import type { Snippet } from 'svelte';

  let { name = 'sparkles', size = 18, class: className = '' }: { name?: string; size?: number; class?: string } = $props();
  const icons: Record<string, Component<any>> = { check: Check, calendar: CalendarDays, habits: Flame, journal: BookOpen, notes: NotebookPen, people: UsersRound, mood: Heart, quicknote: StickyNote, logbook: BookMarked, areas: Map, goals: Target, notebooks: NotebookPen, templates: FileText, memories: Sparkles, integrations: Plug, settings: Settings, search: Search, close: X, menu: Menu, clock: Clock, add: Plus, refresh: RefreshCw, external: ArrowUpRight, play: Play, more: ChevronDown, security: ShieldAlert, 'chevron-left': ChevronLeft, 'chevron-right': ChevronRight, circle: Circle };
  const Icon = $derived(icons[name] ?? Sparkles);
</script>

<Icon {size} class={className} aria-hidden="true" />
