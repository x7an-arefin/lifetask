import type { GoalFormValues, GoalItem, RawGoalRecord } from './goals.model';

export const goalsTransformService = {
  /**
  - @author arefin
  - @description Normalizes a raw Goal API record and merges task progress metrics
  */
  fromApi(
    raw: RawGoalRecord,
    progress?: { totalTasks: number; completedTasks: number; progressPercent: number }
  ): GoalItem {
    return {
      id: raw.id,
      areaId: raw.areaId ?? '',
      title: raw.title ?? 'Untitled Goal',
      description: raw.description ?? '',
      color: raw.color ?? 'blue',
      dueDate: raw.dueDate ?? null,
      status: (raw.status as GoalItem['status']) ?? 'active',
      progressPercent: progress?.progressPercent ?? 0,
      totalTasks: progress?.totalTasks ?? 0,
      completedTasks: progress?.completedTasks ?? 0,
      sortOrder: raw.sortOrder ?? 0
    };
  },

  /**
  - @author arefin
  - @description Builds a create payload for the Goals API
  */
  toCreatePayload(values: GoalFormValues, sortOrder: number): Record<string, unknown> {
    return {
      areaId: values.areaId,
      title: values.title.trim(),
      description: values.description?.trim() || null,
      icon: null,
      color: values.color,
      dueDate: values.dueDate?.trim() || null,
      status: values.status,
      completedAt: values.status === 'completed' ? Date.now() : null,
      sortOrder,
      isEncrypted: false,
      encryptionNonce: null
    };
  },

  /**
  - @author arefin
  - @description Builds a partial update payload for the Goals API
  */
  toUpdatePayload(values: GoalFormValues): Record<string, unknown> {
    return {
      areaId: values.areaId,
      title: values.title.trim(),
      description: values.description?.trim() || null,
      color: values.color,
      dueDate: values.dueDate?.trim() || null,
      status: values.status,
      completedAt: values.status === 'completed' ? Date.now() : null
    };
  }
};
