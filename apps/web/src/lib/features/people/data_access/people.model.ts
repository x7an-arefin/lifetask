import { z } from 'zod';

export const contactFormSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(255),
  lastName: z.string().max(255).optional(),
  category: z.string().min(1).default('friend'),
  intention: z.enum(['okay_as_is', 'want_to_improve', 'stay_in_touch']).default('stay_in_touch'),
  reconnectCadence: z.string().max(120).optional(),
  birthday: z.string().max(32).optional(),
  avatarColor: z.string().default('blue'),
  customFieldsText: z.string().max(5000).optional()
});

export type ContactFormValues = z.infer<typeof contactFormSchema>;

export interface ContactMemoryItem {
  id: string;
  contactId: string;
  content: string;
  memoryDate: string;
}

export interface ContactItem {
  id: string;
  firstName: string;
  lastName: string;
  category: string;
  intention: string;
  reconnectCadence: string;
  lastConnectedAt: number | null;
  nextReconnectAt: number | null;
  birthday: string | null;
  avatarColor: string;
  customFields: Record<string, string>;
  isOverdue: boolean;
  overdueDays: number;
}

export interface RawContactRecord {
  id: string;
  firstName?: string;
  lastName?: string | null;
  category?: string;
  intention?: string;
  reconnectCadence?: string | null;
  lastConnectedAt?: number | null;
  nextReconnectAt?: number | null;
  birthday?: string | null;
  avatarColor?: string;
  customFieldsJson?: string | null;
}
