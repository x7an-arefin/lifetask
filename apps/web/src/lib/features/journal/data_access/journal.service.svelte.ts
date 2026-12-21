import { createContext } from 'svelte';
import { toast } from 'svelte-sonner';
import { todayIsoDate } from '@shared/formatters/date';
import { journalApiService } from './journal-api.service';
import { journalTransformService } from './journal-transform.service';
import {
  journalFormSchema,
  type JournalEntryItem,
  type JournalStats,
  type JournalTemplateItem
} from './journal.model';

export class JournalService {
  entries = $state<JournalEntryItem[]>([]);
  memories = $state<JournalEntryItem[]>([]);
  templates = $state<JournalTemplateItem[]>([]);
  stats = $state<JournalStats>({
    totalEntries: 0,
    totalMemories: 0,
    currentStreak: 0,
    monthsJournaling: 0
  });
  loading = $state(true);
  isSubmitting = $state(false);
  sheetOpen = $state(false);
  editingId = $state<string | null>(null);
  formDate = $state(todayIsoDate());
  formTitle = $state('');
  formContent = $state('');
  formIsMemory = $state(false);
  formMemoryExcerpt = $state('');
  templateSheetOpen = $state(false);
  editingTemplate = $state<string | null>(null);
  newTemplateName = $state('');
  newTemplatePrompt = $state('');
  selectedMonth = $state(todayIsoDate().slice(0, 7));
  filterMode = $state<'all' | 'month' | 'memories'>('all');

  entryDatesSet = $derived(new Set(this.entries.map((entry) => entry.entryDate)));

  filteredEntries = $derived.by(() => {
    if (this.filterMode === 'month') {
      return this.entries.filter((entry) => entry.yearMonth === this.selectedMonth);
    }
    if (this.filterMode === 'memories') {
      return this.entries.filter((entry) => entry.isHappyMemory);
    }
    return this.entries;
  });

  groupedMonths = $derived(journalTransformService.groupByMonth(this.filteredEntries));

  calendarCells = $derived.by(() => {
    const [yearStr, monthStr] = this.selectedMonth.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr);
    const firstDay = new Date(year, month - 1, 1);
    const daysInMonth = new Date(year, month, 0).getDate();
    const startOffset = (firstDay.getDay() + 6) % 7;
    const cells: Array<{ day: number | null; isoDate: string | null }> = [];
    for (let i = 0; i < startOffset; i += 1) {
      cells.push({ day: null, isoDate: null });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const isoDate = `${yearStr}-${monthStr}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, isoDate });
    }
    return cells;
  });

  /**
  - @author arefin
  - @description Shifts the mini-calendar month backward or forward
  */
  shiftMonth(delta: number): void {
    const [yearStr, monthStr] = this.selectedMonth.split('-');
    const next = new Date(Number(yearStr), Number(monthStr) - 1 + delta, 1);
    this.selectedMonth = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`;
  }

  /**
  - @author arefin
  - @description Opens an existing entry for a calendar date or starts a new one for that day
  */
  openForDate(isoDate: string): void {
    const existing = this.entries.find((entry) => entry.entryDate === isoDate);
    if (existing) {
      this.openEdit(existing);
    } else {
      this.openCreate(isoDate);
    }
  }

  /**
  - @author arefin
  - @description Loads journal entries, stats, and default template prompts
  */
  async load(): Promise<void> {
    this.loading = true;
    try {
      const [entries, stats, templates] = await Promise.all([
        journalApiService.listEntries(),
        journalApiService.getStats().catch(() => ({
          totalEntries: 0,
          totalMemories: 0,
          currentStreak: 0,
          monthsJournaling: 0
        })),
        journalApiService.listTemplates().catch(() => [])
      ]);
      this.entries = entries;
      this.stats = stats;
      this.templates = templates;
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to load journal');
    } finally {
      this.loading = false;
    }
  }

  /**
  - @author arefin
  - @description Loads all entries marked as Happy Memories
  */
  async loadMemories(): Promise<void> {
    this.loading = true;
    try {
      this.memories = await journalApiService.listMemories();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to load memories');
    } finally {
      this.loading = false;
    }
  }

  /**
  - @author arefin
  - @description Loads customizable daily reflection templates
  */
  async loadTemplates(): Promise<void> {
    this.loading = true;
    try {
      this.templates = await journalApiService.listTemplates();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to load templates');
    } finally {
      this.loading = false;
    }
  }

  /**
  - @author arefin
  - @description Opens the right-side sheet to write a new daily journal entry
  */
  openCreate(date = todayIsoDate()): void {
    this.editingId = null;
    this.formDate = date;
    this.formTitle = '';
    const defaultTpl = this.templates.find((t) => t.isDefault) ?? this.templates[0];
    this.formContent = defaultTpl ? `${defaultTpl.content}\n\n` : '';
    this.formIsMemory = false;
    this.formMemoryExcerpt = '';
    this.sheetOpen = true;
  }

  /**
  - @author arefin
  - @description Opens the right-side sheet populated with an existing journal entry
  */
  openEdit(entry: JournalEntryItem): void {
    this.editingId = entry.id;
    this.formDate = entry.entryDate;
    this.formTitle = entry.title ?? '';
    this.formContent = entry.content;
    this.formIsMemory = entry.isHappyMemory;
    this.formMemoryExcerpt = entry.happyMemoryExcerpt ?? '';
    this.sheetOpen = true;
  }

  /**
  - @author arefin
  - @description Validates and saves the Journal entry form
  */
  async submitForm(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const parsed = journalFormSchema.safeParse({
      entryDate: this.formDate,
      title: this.formTitle,
      content: this.formContent,
      isHappyMemory: this.formIsMemory,
      happyMemoryExcerpt: this.formMemoryExcerpt
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? 'Invalid journal entry');
      return;
    }

    this.isSubmitting = true;
    try {
      if (this.editingId) {
        await journalApiService.updateEntry(
          this.editingId,
          journalTransformService.toUpdatePayload(parsed.data)
        );
        toast.success('Journal entry updated');
      } else {
        await journalApiService.createEntry(
          journalTransformService.toCreatePayload(parsed.data)
        );
        toast.success('Journal entry saved');
      }
      this.sheetOpen = false;
      await this.load();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to save journal entry');
    } finally {
      this.isSubmitting = false;
    }
  }

  /**
  - @author arefin
  - @description Deletes a journal entry
  */
  async deleteEntry(id: string): Promise<void> {
    try {
      await journalApiService.removeEntry(id);
      this.entries = this.entries.filter((item) => item.id !== id);
      toast.success('Entry deleted');
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to delete entry');
    }
  }

  /**
  - @author arefin
  - @description Opens the right-side sheet to create a new journal reflection template
  */
  openCreateTemplate(): void {
    this.editingTemplate = null;
    this.newTemplateName = '';
    this.newTemplatePrompt = '';
    this.templateSheetOpen = true;
  }

  /**
  - @author arefin
  - @description Opens the right-side sheet populated to edit an existing journal template
  */
  openEditTemplate(template: JournalTemplateItem): void {
    this.editingTemplate = template.id;
    this.newTemplateName = template.name;
    this.newTemplatePrompt = template.content;
    this.templateSheetOpen = true;
  }

  /**
  - @author arefin
  - @description Saves a new or updated daily reflection template from the right-side sheet
  */
  async createTemplate(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (!this.newTemplateName.trim() || !this.newTemplatePrompt.trim()) return;
    this.isSubmitting = true;
    try {
      const name = this.newTemplateName.trim();
      const content = this.newTemplatePrompt.trim();
      if (this.editingTemplate) {
        const updated = await journalApiService.editTemplate(this.editingTemplate, name, content);
        this.templates = this.templates.map((t) => (t.id === updated.id ? updated : t));
        this.editingTemplate = null;
      } else {
        const created = await journalApiService.createTemplate(name, content);
        this.templates = [...this.templates, created];
      }
      this.newTemplateName = '';
      this.newTemplatePrompt = '';
      this.templateSheetOpen = false;
      toast.success('Template saved');
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to save template');
    } finally {
      this.isSubmitting = false;
    }
  }

  /**
  - @author arefin
  - @description Deletes a daily reflection template
  */
  async deleteTemplate(id: string): Promise<void> {
    try {
      await journalApiService.removeTemplate(id);
      this.templates = this.templates.filter((item) => item.id !== id);
      toast.success('Template deleted');
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to delete template');
    }
  }
}

export const [getJournalService, setJournalService] = createContext<JournalService>();
