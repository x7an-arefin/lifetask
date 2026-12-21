import { createContext } from 'svelte';
import { toast } from 'svelte-sonner';
import { countMarkdownWords, toggleMarkdownTaskLine } from '@shared/editor/markdown';
import { notesApiService } from './notes-api.service';
import { notesTransformService } from './notes-transform.service';
import { noteFormSchema, type NotebookItem, type NoteItem } from './notes.model';

export class NotesService {
  items = $state<NoteItem[]>([]);
  notebooks = $state<NotebookItem[]>([]);
  selectedNotebookId = $state('');
  selectedNoteId = $state<string | null>(null);
  searchQuery = $state('');
  loading = $state(true);
  isSubmitting = $state(false);
  sheetOpen = $state(false);
  editingId = $state<string | null>(null);
  formNotebookId = $state('');
  formTitle = $state('');
  formContent = $state('');
  formTagsText = $state('');
  formIsPinned = $state(false);
  formIsTemplate = $state(false);
  notebookSheetOpen = $state(false);
  isSubmittingNotebook = $state(false);
  editingNotebook = $state<string | null>(null);
  newNotebookName = $state('');
  newNotebookColor = $state('blue');
  quickViewNoteId = $state<string | null>(null);
  quickViewOpen = $state(false);
  shareSheetOpen = $state(false);
  shareNoteId = $state<string | null>(null);
  shareBusy = $state(false);
  activeShareByNoteId = $state<Record<string, { id: string; slug: string }>>({});

  filteredNotes = $derived.by(() => {
    const q = this.searchQuery.trim().toLowerCase();
    return [...this.items]
      .filter((note) => {
        if (this.selectedNotebookId && note.notebookId !== this.selectedNotebookId) return false;
        if (q && !note.title.toLowerCase().includes(q) && !note.content.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => Number(b.isPinned) - Number(a.isPinned) || b.updatedAt - a.updatedAt);
  });

  activeNote = $derived(
    this.filteredNotes.find((item) => item.id === this.selectedNoteId) ?? this.filteredNotes[0] ?? null
  );
  quickViewNote = $derived(this.items.find((item) => item.id === this.quickViewNoteId) ?? null);
  shareNote = $derived(this.items.find((item) => item.id === this.shareNoteId) ?? null);

  /**
  - @author arefin
  - @description Loads notebooks and encrypted notes from the backend API
  */
  async load(): Promise<void> {
    this.loading = true;
    try {
      const [notebooks, rawNotes] = await Promise.all([
        notesApiService.listNotebooks(),
        notesApiService.listNotes()
      ]);
      this.notebooks = notebooks;
      this.items = rawNotes.map((row) => notesTransformService.fromApi(row));
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to load notes');
    } finally {
      this.loading = false;
    }
  }

  /**
  - @author arefin
  - @description Removes an empty notebook folder after verifying no notes remain inside
  */
  async removeNotebook(id: string): Promise<void> {
    try {
      const matches = await notesApiService.hasNotes(id);
      if (matches) return void toast.error('Move notes out of this notebook first');
      await notesApiService.removeNotebook(id);
      this.notebooks = this.notebooks.filter(nb => nb.id !== id);
    } catch {
      toast.error('Unable to remove notebook');
    }
  }

  /**
  - @author arefin
  - @description Opens the right-side sheet to create a new notebook folder
  */
  openCreateNotebook(): void {
    this.editingNotebook = null;
    this.newNotebookName = '';
    this.newNotebookColor = 'blue';
    this.notebookSheetOpen = true;
  }

  /**
  - @author arefin
  - @description Opens the right-side sheet populated to edit an existing notebook folder
  */
  openEditNotebook(notebook: NotebookItem): void {
    this.editingNotebook = notebook.id;
    this.newNotebookName = notebook.name;
    this.newNotebookColor = notebook.color || 'blue';
    this.notebookSheetOpen = true;
  }

  /**
  - @author arefin
  - @description Creates or renames a notebook folder from the right-side form sheet
  */
  async createNotebook(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const name = this.newNotebookName.trim();
    if (!name) return;
    this.isSubmittingNotebook = true;
    try {
      if (this.editingNotebook) {
        const updated = await notesApiService.renameNotebook(
          this.editingNotebook,
          name,
          this.newNotebookColor
        );
        this.notebooks = this.notebooks.map((nb) => (nb.id === updated.id ? updated : nb));
        this.editingNotebook = null;
        this.newNotebookName = '';
        this.notebookSheetOpen = false;
        toast.success('Notebook updated');
        return;
      }
      const created = await notesApiService.createNotebook(name, this.newNotebookColor);
      this.notebooks = [...this.notebooks, created];
      this.newNotebookName = '';
      this.notebookSheetOpen = false;
      toast.success('Notebook created');
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to save notebook');
    } finally {
      this.isSubmittingNotebook = false;
    }
  }

  /**
  - @author arefin
  - @description Opens the right-side sheet to create a new Note
  */
  openCreate(): void {
    this.editingId = null;
    this.formNotebookId = this.selectedNotebookId;
    this.formTitle = '';
    this.formContent = '';
    this.formTagsText = '';
    this.formIsPinned = false;
    this.formIsTemplate = false;
    this.sheetOpen = true;
  }

  /**
  - @author arefin
  - @description Opens the right-side sheet populated with an existing Note
  */
  openEdit(note: NoteItem): void {
    this.editingId = note.id;
    this.formNotebookId = note.notebookId ?? '';
    this.formTitle = note.title;
    this.formContent = note.content;
    this.formTagsText = note.tags.join(', ');
    this.formIsPinned = note.isPinned;
    this.formIsTemplate = note.isTemplate;
    this.sheetOpen = true;
  }

  /**
  - @author arefin
  - @description Validates and saves the Note form sheet
  */
  async submitForm(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const parsed = noteFormSchema.safeParse({
      notebookId: this.formNotebookId || null,
      title: this.formTitle,
      content: this.formContent,
      tagsText: this.formTagsText,
      isPinned: this.formIsPinned,
      isTemplate: this.formIsTemplate
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? 'Invalid note fields');
      return;
    }

    this.isSubmitting = true;
    try {
      if (this.editingId) {
        const updated = await notesApiService.updateNote(
          this.editingId,
          notesTransformService.toUpdatePayload(parsed.data)
        );
        const mapped = notesTransformService.fromApi(updated);
        this.items = this.items.map((item) => (item.id === mapped.id ? mapped : item));
        toast.success('Note updated');
      } else {
        const created = await notesApiService.createNote(
          notesTransformService.toCreatePayload(parsed.data)
        );
        const mapped = notesTransformService.fromApi(created);
        this.items = [mapped, ...this.items];
        this.selectedNoteId = mapped.id;
        toast.success('Note created');
      }
      this.sheetOpen = false;
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to save note');
    } finally {
      this.isSubmitting = false;
    }
  }

  /**
  - @author arefin
  - @description Toggles the pinned status of a note
  */
  async togglePin(note: NoteItem): Promise<void> {
    try {
      const updated = await notesApiService.updateNote(note.id, { isPinned: !note.isPinned });
      const mapped = notesTransformService.fromApi(updated);
      this.items = this.items.map((item) => (item.id === mapped.id ? mapped : item));
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to toggle pin');
    }
  }

  /**
  - @author arefin
  - @description Toggles the nth Markdown task checkbox inside a note and persists changes
  */
  async toggleChecklistTask(note: NoteItem, taskIndex: number, checked: boolean): Promise<void> {
    const nextContent = toggleMarkdownTaskLine(note.content, taskIndex, checked);
    if (nextContent === note.content) return;
    try {
      const updated = await notesApiService.updateNote(note.id, {
        content: nextContent,
        wordCount: countMarkdownWords(nextContent)
      });
      const mapped = notesTransformService.fromApi(updated);
      this.items = this.items.map((item) => (item.id === mapped.id ? mapped : item));
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to update checklist');
    }
  }

  /**
  - @author arefin
  - @description Persists live Markdown edits directly for the selected note
  */
  async updateActiveContent(note: NoteItem, nextContent: string): Promise<void> {
    const previous = note.content;
    if (nextContent === previous) return;
    this.items = this.items.map((item) =>
      item.id === note.id
        ? { ...item, content: nextContent, wordCount: countMarkdownWords(nextContent) }
        : item
    );
    try {
      const updated = await notesApiService.updateNote(note.id, {
        content: nextContent,
        wordCount: countMarkdownWords(nextContent)
      });
      const mapped = notesTransformService.fromApi(updated);
      this.items = this.items.map((item) => (item.id === mapped.id ? mapped : item));
    } catch (cause) {
      this.items = this.items.map((item) => (item.id === note.id ? { ...item, content: previous } : item));
      toast.error(cause instanceof Error ? cause.message : 'Unable to save note changes');
    }
  }

  /**
  - @author arefin
  - @description Instantiates a fresh editable note from an existing template
  */
  async instantiateTemplate(templateNote: NoteItem): Promise<void> {
    try {
      const created = await notesApiService.createFromTemplate(
        templateNote.id,
        this.selectedNotebookId || null,
        `${templateNote.title} (${new Date().toISOString().slice(0, 10)})`
      );
      const mapped = notesTransformService.fromApi(created);
      this.items = [mapped, ...this.items];
      this.selectedNoteId = mapped.id;
      toast.success('Created note from template');
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to use template');
    }
  }

  /**
  - @author arefin
  - @description Copies an internal deep link for referencing the note from tasks or journal entries
  */
  async copyDeepLink(noteId: string): Promise<void> {
    const link = `lifetask://notes/${noteId}`;
    await navigator.clipboard?.writeText(link).catch(() => undefined);
    toast.success('Deep link copied to clipboard');
  }

  /**
  - @author arefin
  - @description Opens the right-side Quick View sheet for inspecting or checking off a note
  */
  openQuickView(note: NoteItem): void {
    this.quickViewNoteId = note.id;
    this.selectedNoteId = note.id;
    this.quickViewOpen = true;
  }

  /**
  - @author arefin
  - @description Opens the right-side public sharing drawer for a specific note
  */
  openShareSheet(note: NoteItem): void {
    this.shareNoteId = note.id;
    this.shareSheetOpen = true;
  }

  /**
  - @author arefin
  - @description Generates and copies a read-only public web link for a note
  */
  async sharePublic(noteId: string): Promise<void> {
    const note = this.items.find((item) => item.id === noteId);
    if (!note) return;
    this.shareBusy = true;
    try {
      const result = await notesApiService.createPublicShare(note.id, note.title, note.content);
      this.activeShareByNoteId = { ...this.activeShareByNoteId, [note.id]: result };
      const shareUrl = `${window.location.origin}/public-notes/${result.slug}`;
      await navigator.clipboard?.writeText(shareUrl).catch(() => undefined);
      toast.success('Public read-only link copied to clipboard');
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to share note');
    } finally {
      this.shareBusy = false;
    }
  }

  /**
  - @author arefin
  - @description Revokes an active public read-only share link for a note
  */
  async revokePublicShare(noteId: string): Promise<void> {
    const activeShare = this.activeShareByNoteId[noteId];
    if (!activeShare) return;
    this.shareBusy = true;
    try {
      await notesApiService.revokePublicShare(activeShare.id);
      const next = { ...this.activeShareByNoteId };
      delete next[noteId];
      this.activeShareByNoteId = next;
      toast.success('Public link revoked');
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to revoke public share');
    } finally {
      this.shareBusy = false;
    }
  }

  /**
  - @author arefin
  - @description Deletes a note permanently
  */
  async deleteNote(noteId: string): Promise<void> {
    try {
      await notesApiService.removeNote(noteId);
      this.items = this.items.filter((item) => item.id !== noteId);
      if (this.selectedNoteId === noteId) this.selectedNoteId = null;
      toast.success('Note deleted');
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to delete note');
    }
  }
}

export const [getNotesService, setNotesService] = createContext<NotesService>();
