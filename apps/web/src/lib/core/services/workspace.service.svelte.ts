import { createContext } from 'svelte';
import { goto } from '$app/navigation';
import { toast } from 'svelte-sonner';
import { ApiError, apiRequest, jsonBody } from './api.service';

export interface ActiveFocusSession {
  id: string;
  taskId: string;
  endsAt: number;
  durationMinutes: number;
}

export interface GlobalSearchItem {
  id: string;
  title: string;
  type: string;
  href: string;
}

export class WorkspaceService {
  sidebarOpen = $state(true);
  sidebarQuery = $state('');
  expandedGroups = $state<string[]>(['everyday', 'workspace']);
  pendingHabitsCount = $state(0);
  overduePeopleCount = $state(0);
  activeFocus = $state<ActiveFocusSession | null>(null);
  currentTime = $state(Date.now());
  globalSearchOpen = $state(false);
  globalQuery = $state('');
  globalResults = $state<GlobalSearchItem[]>([]);
  globalSearchBusy = $state(false);
  quickNoteOpen = $state(false);
  quickNoteId = $state<string | null>(null);
  quickNoteContent = $state('');
  quickNoteStatus = $state('Loading…');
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

  secondsRemaining = $derived(
    this.activeFocus ? Math.max(0, Math.ceil((this.activeFocus.endsAt - this.currentTime) / 1000)) : 0
  );

  /**
  - @author arefin
  - @description Initializes desktop-responsive sidebar state and starts focus timer ticker
  */
  init(): () => void {
    if (typeof window !== 'undefined') {
      this.sidebarOpen = window.innerWidth >= 1024;
    }
    this.loadOverview();
    this.loadQuickNote();
    const interval = setInterval(() => {
      this.currentTime = Date.now();
    }, 1000);
    return () => {
      clearInterval(interval);
      if (this.quickNoteTimer) clearTimeout(this.quickNoteTimer);
    };
  }

  /**
  - @author arefin
  - @description Toggles the navigation sidebar open or closed
  */
  toggleSidebar(): void {
    this.sidebarOpen = !this.sidebarOpen;
  }

  /**
  - @author arefin
  - @description Fetches pending habits, overdue relationships, and active focus session counts
  */
  async loadOverview(): Promise<void> {
    try {
      const overview = await apiRequest<{
        pendingHabits?: number;
        overdueContacts?: number;
        activeFocus?: ActiveFocusSession | null;
      }>('/workspace-sync/overview');
      this.pendingHabitsCount = overview.pendingHabits ?? 0;
      this.overduePeopleCount = overview.overdueContacts ?? 0;
      this.activeFocus = overview.activeFocus ?? null;
    } catch {
      this.pendingHabitsCount = 0;
    }
  }

  /**
  - @author arefin
  - @description Starts a 25-minute or custom focus timer for a specific task
  */
  async startFocus(taskId: string, durationMinutes = 25): Promise<void> {
    try {
      const session = await apiRequest<ActiveFocusSession>('/task-workflows/focus/start', {
        method: 'POST',
        body: jsonBody({ taskId, durationMinutes })
      });
      this.activeFocus = session;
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
    try {
      await apiRequest(`/task-workflows/focus/${focusId}/complete`, { method: 'POST', body: jsonBody({}) });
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
    try {
      await apiRequest(`/task-workflows/focus/${focusId}/cancel`, { method: 'POST', body: jsonBody({}) });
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
      this.quickNoteStatus = error instanceof ApiError && error.code === 'QUEUED' ? 'Pending review' : error instanceof ApiError && error.status === 409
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
          title: this.quickNoteContent.split('\n')[0].slice(0, 80) || 'Quick Note',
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
  - @description Executes global cross-module search across tasks, notes, journal, and contacts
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
      const response = await apiRequest<{ items?: GlobalSearchItem[] }>(
        `/workspace-sync/search?q=${encodeURIComponent(trimmed)}&limit=20`
      );
      this.globalResults = response.items ?? [];
    } catch {
      this.globalResults = [];
    } finally {
      this.globalSearchBusy = false;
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
    const today = new Date().toISOString().slice(0, 10);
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
      else if (key === 'm') this.moodSheetOpen = true;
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
