import { createContext } from 'svelte';
import { goto } from '$app/navigation';
import { toast } from 'svelte-sonner';
import { ApiError, apiRequest, jsonBody } from './api.service';
import { vault } from '@core/vault/vault.svelte';
import { todayIsoDate } from '@shared/formatters/date';

export interface ActiveFocusSession {
  id: string;
  taskId: string;
  endsAt: number;
  durationMinutes: number;
}

export interface GlobalSearchItem {
  id: string;
  title: string;
  subtitle?: string;
  type: string;
  href: string;
}

interface RawSearchResponse {
  tasks?: Array<{ id: string; title: string; status?: string }>;
  goals?: Array<{ id: string; title: string; status?: string }>;
  notes?: Array<{ id: string; title: string }>;
  journalEntries?: Array<{ id: string; entryDate: string; title?: string | null }>;
  habits?: Array<{ id: string; name: string; period?: string }>;
  contacts?: Array<{ id: string; firstName: string; lastName?: string | null; category?: string }>;
}

/**
- @author arefin
- @description Plays a soft celebratory Web Audio chime when a focus timer completes
*/
function playCompletionChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.46);
  } catch {
    return;
  }
}

export class WorkspaceService {
  sidebarOpen = $state(true);
  sidebarQuery = $state('');
  expandedGroups = $state<string[]>(['everyday', 'workspace']);
  pendingHabitsCount = $state(0);
  overduePeopleCount = $state(0);
  justCameUpTasksCount = $state(0);
  activeFocus = $state<ActiveFocusSession | null>(null);
  activeFocusTitle = $state('');
  focusOverlayOpen = $state(false);
  currentTime = $state(Date.now());
  globalSearchOpen = $state(false);
  globalQuery = $state('');
  globalResults = $state<GlobalSearchItem[]>([]);
  globalSearchBusy = $state(false);
  quickNoteOpen = $state(false);
  quickNoteId = $state<string | null>(null);
  quickNoteContent = $state('');
  quickNoteStatus = $state('Loading...');
  quickNoteSaving = $state(false);
  moodSheetOpen = $state(false);
  moodScore = $state(4);
  energyScore = $state(4);
  stressScore = $state(2);
  moodEmotions = $state<string[]>([]);
  moodNote = $state('');
  moodSaving = $state(false);
  rightCalendarOpen = $state(false);
  private quickNoteRevision = 1;
  private quickNoteTimer: ReturnType<typeof setTimeout> | undefined;
  private focusChimePlayedForId = '';

  secondsRemaining = $derived(
    this.activeFocus ? Math.max(0, Math.ceil((this.activeFocus.endsAt - this.currentTime) / 1000)) : 0
  );

  /**
  - @author arefin
  - @description Initializes responsive sidebar defaults and starts focus timer ticker
  */
  init(): () => void {
    let removeMediaListener: (() => void) | undefined;
    if (typeof window !== 'undefined') {
      const desktopQuery = window.matchMedia('(min-width: 1024px)');
      const savedDesktopOpen = localStorage.getItem('lifetask:sidebar_open');
      this.sidebarOpen = desktopQuery.matches ? savedDesktopOpen !== '0' : false;
      const onViewportChange = (event: MediaQueryListEvent) => {
        if (event.matches) {
          this.sidebarOpen = localStorage.getItem('lifetask:sidebar_open') !== '0';
        } else {
          this.sidebarOpen = false;
        }
      };
      desktopQuery.addEventListener('change', onViewportChange);
      removeMediaListener = () => desktopQuery.removeEventListener('change', onViewportChange);
    }
    this.loadOverview();
    this.loadQuickNote();
    const interval = setInterval(() => {
      this.currentTime = Date.now();
      if (
        this.activeFocus &&
        this.secondsRemaining === 0 &&
        this.focusChimePlayedForId !== this.activeFocus.id
      ) {
        this.focusChimePlayedForId = this.activeFocus.id;
        playCompletionChime();
        toast.success('Focus block finished — ready to wrap up?');
      }
    }, 1000);
    return () => {
      clearInterval(interval);
      removeMediaListener?.();
      if (this.quickNoteTimer) clearTimeout(this.quickNoteTimer);
    };
  }

  /**
  - @author arefin
  - @description Toggles the navigation sidebar open or closed cleanly across all viewports
  */
  toggleSidebar(): void {
    this.sidebarOpen = !this.sidebarOpen;
    if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
      localStorage.setItem('lifetask:sidebar_open', this.sidebarOpen ? '1' : '0');
    }
  }

  /**
  - @author arefin
  - @description Fetches pending habits, overdue contacts, surfaced tasks, and active focus session
  */
  async loadOverview(): Promise<void> {
    try {
      const overview = await apiRequest<{
        pendingHabitsCount?: number;
        overdueRelationshipsCount?: number;
        justCameUpTasksCount?: number;
        activeFocusSession?: ActiveFocusSession | null;
      }>(`/workspace-sync/overview?today=${encodeURIComponent(todayIsoDate())}`);
      this.pendingHabitsCount = overview.pendingHabitsCount ?? 0;
      this.overduePeopleCount = overview.overdueRelationshipsCount ?? 0;
      this.justCameUpTasksCount = overview.justCameUpTasksCount ?? 0;
      this.activeFocus = overview.activeFocusSession ?? null;
      if (this.activeFocus && !this.activeFocusTitle) {
        this.resolveFocusTaskTitle(this.activeFocus.taskId);
      }
    } catch {
      this.pendingHabitsCount = 0;
    }
  }

  /**
  - @author arefin
  - @description Loads the readable title of the currently active focus session task
  */
  async resolveFocusTaskTitle(taskId: string): Promise<void> {
    try {
      const task = await apiRequest<{ title?: string }>(`/tasks/${taskId}`);
      if (task?.title) {
        this.activeFocusTitle = task.title;
      }
    } catch {
      this.activeFocusTitle = '';
    }
  }

  /**
  - @author arefin
  - @description Starts a 25-minute or custom focus timer for a specific task
  */
  async startFocus(taskId: string, durationMinutes = 25, taskTitle = ''): Promise<void> {
    try {
      const session = await apiRequest<ActiveFocusSession>('/task-workflows/focus/start', {
        method: 'POST',
        body: jsonBody({ taskId, durationMinutes })
      });
      this.focusChimePlayedForId = '';
      this.activeFocus = session;
      this.activeFocusTitle = taskTitle;
      if (!taskTitle) {
        this.resolveFocusTaskTitle(taskId);
      }
      toast.success(`Focus timer started (${durationMinutes}m)`);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to start focus timer');
    }
  }

  /**
  - @author arefin
  - @description Marks the currently running focus session as completed
  */
  async completeFocus(): Promise<void> {
    if (!this.activeFocus) return;
    const focusId = this.activeFocus.id;
    this.activeFocus = null;
    this.activeFocusTitle = '';
    this.focusOverlayOpen = false;
    try {
      await apiRequest(`/task-workflows/focus/${focusId}/complete`, {
        method: 'POST',
        body: jsonBody({})
      });
      toast.success('Focus session completed');
      await this.loadOverview();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to complete focus session');
    }
  }

  /**
  - @author arefin
  - @description Cancels the currently running focus session
  */
  async cancelFocus(): Promise<void> {
    if (!this.activeFocus) return;
    const focusId = this.activeFocus.id;
    this.activeFocus = null;
    this.activeFocusTitle = '';
    this.focusOverlayOpen = false;
    try {
      await apiRequest(`/task-workflows/focus/${focusId}/cancel`, {
        method: 'POST',
        body: jsonBody({})
      });
      toast.info('Focus timer cancelled');
      await this.loadOverview();
    } catch {
      await this.loadOverview();
    }
  }

  /**
  - @author arefin
  - @description Loads the persistent encrypted Quick Note scratchpad
  */
  async loadQuickNote(): Promise<void> {
    try {
      const result = await apiRequest<{
        items?: Array<{ id: string; content: string; revision?: number }>;
      }>('/quick-notes?limit=1');
      const first = result.items?.[0];
      this.quickNoteStatus = 'Ready';
      if (first) {
        this.quickNoteId = first.id;
        this.quickNoteContent = first.content ?? '';
        this.quickNoteRevision = first.revision ?? 1;
      }
    } catch {
      this.quickNoteStatus = 'Offline';
    }
  }

  /**
  - @author arefin
  - @description Debounces and persists Quick Note edits to the API
  */
  scheduleQuickNoteSave(nextContent: string): void {
    this.quickNoteContent = nextContent;
    this.quickNoteStatus = 'Saving...';
    if (this.quickNoteTimer) clearTimeout(this.quickNoteTimer);
    this.quickNoteTimer = setTimeout(() => {
      this.persistQuickNote();
    }, 450);
  }

  /**
  - @author arefin
  - @description Saves the Quick Note scratchpad immediately
  */
  async persistQuickNote(): Promise<void> {
    if (this.quickNoteSaving) return;
    const content = this.quickNoteContent;
    const revision = this.quickNoteId ? this.quickNoteRevision + 1 : 1;
    this.quickNoteSaving = true;
    try {
      if (this.quickNoteId) {
        await apiRequest(`/quick-notes/${this.quickNoteId}`, {
          method: 'PATCH',
          body: jsonBody({
            content,
            revision
          })
        });
      } else {
        const created = await apiRequest<{ id: string }>('/quick-notes', {
          method: 'POST',
          body: jsonBody({
            content,
            revision,
            lastPromotedTarget: null,
            lastPromotedId: null,
            lastPromotedAt: null,
            isEncrypted: false,
            encryptionNonce: null
          })
        });
        this.quickNoteId = created.id;
      }
      this.quickNoteRevision = revision;
      this.quickNoteStatus = 'Saved';
    } catch (error) {
      this.quickNoteStatus =
        error instanceof ApiError && error.code === 'QUEUED'
          ? 'Pending review'
          : error instanceof ApiError && error.status === 409
            ? 'Conflict: copy your draft before reloading'
            : 'Save failed';
    } finally {
      this.quickNoteSaving = false;
      if (content !== this.quickNoteContent) this.scheduleQuickNoteSave(this.quickNoteContent);
    }
  }

  /**
  - @author arefin
  - @description Promotes the active Quick Note into a permanent Note or Journal entry
  */
  async promoteQuickNote(target: 'note' | 'journal'): Promise<void> {
    if (!['Saved', 'Ready'].includes(this.quickNoteStatus)) {
      toast.error('Save the quick note before promoting it');
      return;
    }
    const content = this.quickNoteContent;
    if (!content.trim()) {
      toast.error('Write something in Quick Note first');
      return;
    }
    this.quickNoteSaving = true;
    try {
      await apiRequest('/daily-planner/quick-note/promote', {
        method: 'POST',
        body: jsonBody({
          target,
          title:
            this.quickNoteContent
              .split('\n')[0]
              .replace(/^#+\s*/, '')
              .slice(0, 80) || 'Quick Note',
          clearAfter: false
        })
      });
      this.quickNoteRevision += 1;
      toast.success(target === 'note' ? 'Promoted to Notes' : 'Promoted to Journal');
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to promote Quick Note');
    } finally {
      this.quickNoteSaving = false;
      if (content !== this.quickNoteContent) this.scheduleQuickNoteSave(this.quickNoteContent);
    }
  }

  /**
  - @author arefin
  - @description Executes global cross-module search with decrypted client fallback when Vault is active
  */
  async runGlobalSearch(query: string): Promise<void> {
    this.globalQuery = query;
    const trimmed = query.trim();
    if (!trimmed) {
      this.globalResults = [];
      return;
    }
    this.globalSearchBusy = true;
    try {
      const needle = trimmed.toLowerCase();
      const collected = new Map<string, GlobalSearchItem>();

      const addItem = (item: GlobalSearchItem) => {
        const key = `${item.type}:${item.id}`;
        if (!collected.has(key)) collected.set(key, item);
      };

      const serverResponse = await apiRequest<RawSearchResponse>(
        `/workspace-sync/search?q=${encodeURIComponent(trimmed)}&limitPerModule=8`
      ).catch(() => ({} as RawSearchResponse));

      for (const task of serverResponse.tasks ?? []) {
        addItem({ id: task.id, title: task.title, subtitle: task.status, type: 'Task', href: '/tasks' });
      }
      for (const goal of serverResponse.goals ?? []) {
        addItem({ id: goal.id, title: goal.title, subtitle: goal.status, type: 'Goal', href: '/goals' });
      }
      for (const note of serverResponse.notes ?? []) {
        addItem({ id: note.id, title: note.title, type: 'Note', href: '/notes' });
      }
      for (const entry of serverResponse.journalEntries ?? []) {
        addItem({
          id: entry.id,
          title: entry.title || entry.entryDate,
          subtitle: entry.entryDate,
          type: 'Journal',
          href: '/journal'
        });
      }
      for (const habit of serverResponse.habits ?? []) {
        addItem({ id: habit.id, title: habit.name, subtitle: habit.period, type: 'Habit', href: '/habits' });
      }
      for (const contact of serverResponse.contacts ?? []) {
        addItem({
          id: contact.id,
          title: [contact.firstName, contact.lastName].filter(Boolean).join(' '),
          subtitle: contact.category,
          type: 'Contact',
          href: '/people'
        });
      }

      if (vault.record && !vault.locked) {
        const [tasksRes, notesRes, journalRes, goalsRes, habitsRes, contactsRes] =
          await Promise.allSettled([
            apiRequest<{ items?: Array<{ id: string; title?: string; description?: string; status?: string }> }>('/tasks?limit=100'),
            apiRequest<{ items?: Array<{ id: string; title?: string; content?: string }> }>('/notes?limit=100'),
            apiRequest<{ items?: Array<{ id: string; entryDate: string; title?: string; content?: string }> }>('/journal-entries?limit=100'),
            apiRequest<{ items?: Array<{ id: string; title?: string; description?: string; status?: string }> }>('/goals?limit=100'),
            apiRequest<{ items?: Array<{ id: string; name?: string; description?: string; period?: string }> }>('/habits?limit=100'),
            apiRequest<{ items?: Array<{ id: string; firstName?: string; lastName?: string; nickname?: string; category?: string }> }>('/contacts?limit=100')
          ]);

        if (tasksRes.status === 'fulfilled') {
          for (const item of tasksRes.value.items ?? []) {
            if (
              (item.title ?? '').toLowerCase().includes(needle) ||
              (item.description ?? '').toLowerCase().includes(needle)
            ) {
              addItem({ id: item.id, title: item.title ?? 'Task', subtitle: item.status, type: 'Task', href: '/tasks' });
            }
          }
        }
        if (notesRes.status === 'fulfilled') {
          for (const item of notesRes.value.items ?? []) {
            if (
              (item.title ?? '').toLowerCase().includes(needle) ||
              (item.content ?? '').toLowerCase().includes(needle)
            ) {
              addItem({ id: item.id, title: item.title ?? 'Note', type: 'Note', href: '/notes' });
            }
          }
        }
        if (journalRes.status === 'fulfilled') {
          for (const item of journalRes.value.items ?? []) {
            if (
              (item.title ?? '').toLowerCase().includes(needle) ||
              (item.content ?? '').toLowerCase().includes(needle)
            ) {
              addItem({
                id: item.id,
                title: item.title || item.entryDate,
                subtitle: item.entryDate,
                type: 'Journal',
                href: '/journal'
              });
            }
          }
        }
        if (goalsRes.status === 'fulfilled') {
          for (const item of goalsRes.value.items ?? []) {
            if (
              (item.title ?? '').toLowerCase().includes(needle) ||
              (item.description ?? '').toLowerCase().includes(needle)
            ) {
              addItem({ id: item.id, title: item.title ?? 'Goal', subtitle: item.status, type: 'Goal', href: '/goals' });
            }
          }
        }
        if (habitsRes.status === 'fulfilled') {
          for (const item of habitsRes.value.items ?? []) {
            if (
              (item.name ?? '').toLowerCase().includes(needle) ||
              (item.description ?? '').toLowerCase().includes(needle)
            ) {
              addItem({ id: item.id, title: item.name ?? 'Habit', subtitle: item.period, type: 'Habit', href: '/habits' });
            }
          }
        }
        if (contactsRes.status === 'fulfilled') {
          for (const item of contactsRes.value.items ?? []) {
            const fullName = [item.firstName, item.lastName, item.nickname].filter(Boolean).join(' ');
            if (fullName.toLowerCase().includes(needle)) {
              addItem({
                id: item.id,
                title: [item.firstName, item.lastName].filter(Boolean).join(' ') || 'Contact',
                subtitle: item.category,
                type: 'Contact',
                href: '/people'
              });
            }
          }
        }
      }

      this.globalResults = [...collected.values()].slice(0, 30);
    } catch {
      this.globalResults = [];
    } finally {
      this.globalSearchBusy = false;
    }
  }

  /**
  - @author arefin
  - @description Opens the Daily Mood sheet and loads any saved check-in for the target date
  */
  async openMoodSheet(date = todayIsoDate()): Promise<void> {
    this.moodSheetOpen = true;
    try {
      const result = await apiRequest<{
        items?: Array<{
          checkinDate: string;
          moodScore?: number | null;
          energyScore?: number | null;
          stressScore?: number | null;
          emotionsJson?: string | null;
          note?: string | null;
        }>;
      }>('/wellbeing-checkins?limit=20');
      const match = (result.items ?? []).find((row) => row.checkinDate === date);
      if (match) {
        this.moodScore = match.moodScore ?? 4;
        this.energyScore = match.energyScore ?? 4;
        this.stressScore = match.stressScore ?? 2;
        try {
          const parsed = match.emotionsJson ? JSON.parse(match.emotionsJson) : [];
          this.moodEmotions = Array.isArray(parsed) ? parsed.map(String) : [];
        } catch {
          this.moodEmotions = [];
        }
        this.moodNote = match.note ?? '';
      }
    } catch {
      return;
    }
  }

  /**
  - @author arefin
  - @description Toggles an emotion tag in the daily Mood quick-capture sheet
  */
  toggleMoodEmotion(emotion: string): void {
    this.moodEmotions = this.moodEmotions.includes(emotion)
      ? this.moodEmotions.filter((item) => item !== emotion)
      : [...this.moodEmotions, emotion];
  }

  /**
  - @author arefin
  - @description Saves today's unified Mood, Energy, Stress, and Emotion snapshot
  */
  async submitDailyMood(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    this.moodSaving = true;
    const today = todayIsoDate();
    try {
      await apiRequest('/habit-analytics/wellbeing/upsert', {
        method: 'POST',
        body: jsonBody({
          checkinDate: today,
          moodScore: this.moodScore,
          energyScore: this.energyScore,
          stressScore: this.stressScore,
          emotionsJson: JSON.stringify(this.moodEmotions),
          note: this.moodNote.trim() || null
        })
      });
      this.moodSheetOpen = false;
      toast.success('Daily mood and energy saved');
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to save mood check-in');
    } finally {
      this.moodSaving = false;
    }
  }

  /**
  - @author arefin
  - @description Formats remaining focus seconds as MM:SS
  */
  formatTimer(seconds: number): string {
    const mins = Math.floor(seconds / 60).toString().padStart(2, '0');
    const secs = (seconds % 60).toString().padStart(2, '0');
    return `${mins}:${secs}`;
  }

  /**
  - @author arefin
  - @description Handles global LifeTask keyboard shortcuts outside editable inputs
  */
  handleGlobalKeydown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    const isEditable =
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable);

    if ((event.metaKey || event.ctrlKey) && (event.key.toLowerCase() === 'k' || event.key.toLowerCase() === 'f')) {
      event.preventDefault();
      this.globalSearchOpen = !this.globalSearchOpen;
      return;
    }
    if ((event.metaKey || event.ctrlKey) && event.key === ',') {
      event.preventDefault();
      goto('/settings');
      return;
    }
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
      event.preventDefault();
      this.rightCalendarOpen = !this.rightCalendarOpen;
      return;
    }
    if (isEditable) return;

    if ((event.metaKey || event.ctrlKey) && event.key === '1') {
      event.preventDefault();
      goto('/tasks');
    } else if ((event.metaKey || event.ctrlKey) && event.key === '2') {
      event.preventDefault();
      goto('/habits');
    } else if ((event.metaKey || event.ctrlKey) && event.key === '3') {
      event.preventDefault();
      goto('/journal');
    } else if ((event.metaKey || event.ctrlKey) && event.key === '4') {
      event.preventDefault();
      goto('/notes');
    } else if ((event.metaKey || event.ctrlKey) && event.key === '5') {
      event.preventDefault();
      goto('/people');
    } else if (!event.metaKey && !event.ctrlKey && !event.altKey) {
      const key = event.key.toLowerCase();
      if (key === 't') goto('/tasks');
      else if (key === 'h') goto('/habits');
      else if (key === 'j') goto('/journal');
      else if (key === 'n') goto('/notes');
      else if (key === 'r') goto('/people');
      else if (key === 'm') this.openMoodSheet();
      else if (key === 'q' && this.activeFocus) this.cancelFocus();
    }
  }

  /**
  - @author arefin
  - @description Signs out of the current session and redirects to sign-in
  */
  async signOut(): Promise<void> {
    try {
      await apiRequest('/api/auth/sign-out', { method: 'POST', body: jsonBody({}) });
      await goto('/signin', { replaceState: true, invalidateAll: true });
    } catch {
      toast.error('Sign out failed. Please try again.');
    }
  }
}

export const [getWorkspaceService, setWorkspaceService] = createContext<WorkspaceService>();
