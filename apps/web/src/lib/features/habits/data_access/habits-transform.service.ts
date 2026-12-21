import type { HabitFormValues } from './habits.model';

export const habitsTransformService = {
  /**
  - @author arefin
  - @description Converts validated habit form values into an API create payload
  */
  toCreatePayload(values: HabitFormValues, sortOrder: number): Record<string, unknown> {
    return {
      groupId: values.groupId || null,
      name: values.name.trim(),
      description: values.description?.trim() || null,
      color: values.color,
      period: values.period === 'weekly' ? 'week' : 'day',
      trackingMode: values.trackingMode === 'many_times' ? 'many_times' : 'once',
      targetCount: values.targetCount,
      polarity: values.polarity === 'negative' ? 'bad' : 'positive',
      daysOfWeek: values.daysOfWeek || 'mon,tue,wed,thu,fri,sat,sun',
      scheduledTime: values.scheduledTime?.trim() || null,
      timeNeededMinutes: values.timeNeededMinutes,
      reminderTimesJson: null,
      currentStreak: 0,
      recordStreak: 0,
      isArchived: false,
      sortOrder,
      isEncrypted: false,
      encryptionNonce: null
    };
  },

  /**
  - @author arefin
  - @description Converts validated habit form values into an API update payload
  */
  toUpdatePayload(values: HabitFormValues): Record<string, unknown> {
    return {
      groupId: values.groupId || null,
      name: values.name.trim(),
      description: values.description?.trim() || null,
      color: values.color,
      period: values.period === 'weekly' ? 'week' : 'day',
      trackingMode: values.trackingMode === 'many_times' ? 'many_times' : 'once',
      targetCount: values.targetCount,
      polarity: values.polarity === 'negative' ? 'bad' : 'positive',
      daysOfWeek: values.daysOfWeek || 'mon,tue,wed,thu,fri,sat,sun',
      scheduledTime: values.scheduledTime?.trim() || null,
      timeNeededMinutes: values.timeNeededMinutes
    };
  }
};
