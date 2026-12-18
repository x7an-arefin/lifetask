import type { TimeBlockFormValues } from './calendar.model';

export const calendarTransformService = {
  /**
  - @author arefin
  - @description Converts validated time block form values into an API create payload
  */
  toCreatePayload(values: TimeBlockFormValues): Record<string, unknown> {
    return {
      itemType: 'custom',
      itemId: null,
      title: values.title.trim(),
      blockDate: values.blockDate,
      startMinute: values.startHour * 60 + values.startMinuteOffset,
      durationMinutes: values.durationMinutes,
      color: values.colorId,
      status: 'scheduled',
      isEncrypted: false,
      encryptionNonce: null
    };
  }
};
