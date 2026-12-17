import { createContext } from 'svelte';
import { toast } from 'svelte-sonner';
import { todayIsoDate } from '@shared/formatters/date';
import { peopleApiService } from './people-api.service';
import { peopleTransformService } from './people-transform.service';
import { contactFormSchema, type ContactItem, type ContactMemoryItem } from './people.model';

export class PeopleService {
  items = $state<ContactItem[]>([]);
  selectedId = $state<string | null>(null);
  memoriesByContact = $state<Record<string, ContactMemoryItem[]>>({});
  newMemoryText = $state('');
  loading = $state(true);
  isSubmitting = $state(false);
  sheetOpen = $state(false);
  editingId = $state<string | null>(null);
  formFirstName = $state('');
  formLastName = $state('');
  formCategory = $state('family');
  formIntention = $state<'okay_as_is' | 'want_to_improve' | 'stay_in_touch'>('want_to_improve');
  formCadence = $state('Every month');
  formBirthday = $state('');
  formAvatarColor = $state('blue');
  formCustomFieldsText = $state('');

  selectedContact = $derived(
    this.items.find((item) => item.id === this.selectedId) ?? this.items[0] ?? null
  );

  groupedCategories = $derived.by(() => {
    const labels: Record<string, string> = {
      family: 'Family',
      close_friends: 'Close Friends',
      friend: 'Casual Friends',
      colleague: 'Colleagues'
    };
    const buckets = new Map<string, ContactItem[]>();
    for (const person of this.items) {
      const list = buckets.get(person.category) ?? [];
      list.push(person);
      buckets.set(person.category, list);
    }
    return [...buckets.entries()].map(([key, contacts]) => ({
      key,
      label: labels[key] ?? key,
      contacts
    }));
  });

  /**
  - @author arefin
  - @description Loads all contacts in the Personal CRM
  */
  async load(): Promise<void> {
    this.loading = true;
    try {
      const rows = await peopleApiService.list();
      this.items = rows.map((row) => peopleTransformService.fromApi(row));
      if (this.selectedContact) {
        await this.loadMemories(this.selectedContact.id);
      }
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to load contacts');
    } finally {
      this.loading = false;
    }
  }

  /**
  - @author arefin
  - @description Selects a contact and loads their shared memories timeline
  */
  async selectContact(contactId: string): Promise<void> {
    this.selectedId = contactId;
    await this.loadMemories(contactId);
  }

  /**
  - @author arefin
  - @description Loads shared memories for a specific contact
  */
  async loadMemories(contactId: string): Promise<void> {
    const memories = await peopleApiService.listMemories(contactId).catch(() => []);
    this.memoriesByContact = { ...this.memoriesByContact, [contactId]: memories };
  }

  /**
  - @author arefin
  - @description Logs a reconnection today and clears the overdue badge
  */
  async reconnectToday(contactId: string): Promise<void> {
    try {
      await peopleApiService.reconnectToday(contactId);
      toast.success('Reconnection logged for today');
      await this.load();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to log reconnection');
    }
  }

  /**
  - @author arefin
  - @description Adds a shared memory note to the selected contact
  */
  async addMemory(contactId: string): Promise<void> {
    const text = this.newMemoryText.trim();
    if (!text) return;
    try {
      const created = await peopleApiService.addMemory(contactId, text, todayIsoDate());
      const existing = this.memoriesByContact[contactId] ?? [];
      this.memoriesByContact = { ...this.memoriesByContact, [contactId]: [created, ...existing] };
      this.newMemoryText = '';
      toast.success('Memory saved');
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to save memory');
    }
  }

  /**
  - @author arefin
  - @description Opens the right-side sheet to add a new contact
  */
  openCreate(): void {
    this.editingId = null;
    this.formFirstName = '';
    this.formLastName = '';
    this.formCategory = 'family';
    this.formIntention = 'want_to_improve';
    this.formCadence = 'Every month';
    this.formBirthday = '';
    this.formAvatarColor = 'blue';
    this.formCustomFieldsText = '';
    this.sheetOpen = true;
  }

  /**
  - @author arefin
  - @description Opens the right-side sheet populated with an existing contact
  */
  openEdit(contact: ContactItem): void {
    this.editingId = contact.id;
    this.formFirstName = contact.firstName;
    this.formLastName = contact.lastName;
    this.formCategory = contact.category;
    this.formIntention = (contact.intention as typeof this.formIntention) ?? 'stay_in_touch';
    this.formCadence = contact.reconnectCadence;
    this.formBirthday = contact.birthday ?? '';
    this.formAvatarColor = contact.avatarColor;
    this.formCustomFieldsText = Object.entries(contact.customFields)
      .map(([k, v]) => `${k}: ${v}`)
      .join('\n');
    this.sheetOpen = true;
  }

  /**
  - @author arefin
  - @description Validates and submits the Contact form sheet
  */
  async submitForm(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const parsed = contactFormSchema.safeParse({
      firstName: this.formFirstName,
      lastName: this.formLastName,
      category: this.formCategory,
      intention: this.formIntention,
      reconnectCadence: this.formCadence,
      birthday: this.formBirthday,
      avatarColor: this.formAvatarColor,
      customFieldsText: this.formCustomFieldsText
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? 'Invalid contact fields');
      return;
    }

    this.isSubmitting = true;
    try {
      if (this.editingId) {
        await peopleApiService.update(
          this.editingId,
          peopleTransformService.toUpdatePayload(parsed.data)
        );
        toast.success('Contact updated');
      } else {
        const created = await peopleApiService.create(
          peopleTransformService.toCreatePayload(parsed.data)
        );
        this.selectedId = created.id;
        toast.success('Contact added');
      }
      this.sheetOpen = false;
      await this.load();
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to save contact');
    } finally {
      this.isSubmitting = false;
    }
  }

  /**
  - @author arefin
  - @description Deletes a contact permanently
  */
  async deleteContact(contactId: string): Promise<void> {
    try {
      await peopleApiService.remove(contactId);
      this.items = this.items.filter((item) => item.id !== contactId);
      if (this.selectedId === contactId) this.selectedId = null;
      toast.success('Contact removed');
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to remove contact');
    }
  }
}

export const [getPeopleService, setPeopleService] = createContext<PeopleService>();
