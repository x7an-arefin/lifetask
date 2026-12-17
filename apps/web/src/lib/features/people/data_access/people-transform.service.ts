import type { ContactFormValues, ContactItem, RawContactRecord } from './people.model';

export const peopleTransformService = {
  /**
  - @author arefin
  - @description Normalizes a raw contact API record and computes overdue reconnect status
  */
  fromApi(raw: RawContactRecord): ContactItem {
    let customFields: Record<string, string> = {};
    if (raw.customFieldsJson) {
      try {
        const parsed = JSON.parse(raw.customFieldsJson);
        if (parsed && typeof parsed === 'object') customFields = parsed as Record<string, string>;
      } catch {
        customFields = {};
      }
    }
    const nextAt = raw.nextReconnectAt ?? null;
    const now = Date.now();
    const isOverdue = Boolean(nextAt && nextAt < now);
    const overdueDays = isOverdue && nextAt ? Math.max(1, Math.floor((now - nextAt) / 86_400_000)) : 0;

    return {
      id: raw.id,
      firstName: raw.firstName ?? 'Friend',
      lastName: raw.lastName ?? '',
      category: raw.category ?? 'friend',
      intention: raw.intention ?? 'stay_in_touch',
      reconnectCadence: raw.reconnectCadence ?? '',
      lastConnectedAt: raw.lastConnectedAt ?? null,
      nextReconnectAt: nextAt,
      birthday: raw.birthday ?? null,
      avatarColor: raw.avatarColor ?? 'blue',
      customFields,
      isOverdue,
      overdueDays
    };
  },

  /**
  - @author arefin
  - @description Parses key:value lines into a JSON string for contact custom fields
  */
  parseCustomFields(text: string | undefined): string {
    const result: Record<string, string> = {};
    for (const line of (text ?? '').split('\n')) {
      const idx = line.indexOf(':');
      if (idx > 0) {
        const key = line.slice(0, idx).trim();
        const val = line.slice(idx + 1).trim();
        if (key && val) result[key] = val;
      }
    }
    return JSON.stringify(result);
  },

  /**
  - @author arefin
  - @description Converts contact form values into a create payload
  */
  toCreatePayload(values: ContactFormValues): Record<string, unknown> {
    return {
      firstName: values.firstName.trim(),
      lastName: values.lastName?.trim() || null,
      nickname: null,
      avatarFileId: null,
      avatarColor: values.avatarColor,
      category: values.category,
      intention: values.intention,
      reconnectCadence: values.reconnectCadence?.trim() || null,
      reconnectIntervalDays: null,
      lastConnectedAt: Date.now(),
      nextReconnectAt: null,
      birthday: values.birthday?.trim() || null,
      customFieldsJson: peopleTransformService.parseCustomFields(values.customFieldsText),
      isArchived: false,
      source: null,
      sourceId: null,
      isEncrypted: false,
      encryptionNonce: null
    };
  },

  /**
  - @author arefin
  - @description Converts contact form values into a partial update payload
  */
  toUpdatePayload(values: ContactFormValues): Record<string, unknown> {
    return {
      firstName: values.firstName.trim(),
      lastName: values.lastName?.trim() || null,
      avatarColor: values.avatarColor,
      category: values.category,
      intention: values.intention,
      reconnectCadence: values.reconnectCadence?.trim() || null,
      birthday: values.birthday?.trim() || null,
      customFieldsJson: peopleTransformService.parseCustomFields(values.customFieldsText)
    };
  }
};
