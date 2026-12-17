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
  newTemplateName = $state('');
  newTemplatePrompt = $state('');

  groupedMonths = $derived(journalTransformService.groupByMonth(this.entries));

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
    this.formContent = defaultTpl ? `${defaultTpl.promptText}\n\n` : '';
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
  - @description Saves a new daily reflection template
  */
  async createTemplate(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    if (!this.newTemplateName.trim() || !this.newTemplatePrompt.trim()) return;
    this.isSubmitting = true;
    try {
      const created = await journalApiService.createTemplate(
        this.newTemplateName.trim(),
        this.newTemplatePrompt.trim()
      );
      this.templates = [...this.templates, created];
      this.newTemplateName = '';
      this.newTemplatePrompt = '';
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
