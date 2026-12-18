import type { WorkflowType } from '@features/areas';
import { todayIsoDate } from '@shared/formatters/date';
import {
  WORKFLOW_SECTIONS,
  type RawTaskRecord,
  type TaskFormValues,
  type TaskItem,
  type TaskSectionBucket
} from './tasks.model';

export const tasksTransformService = {
  /**
  - @author arefin
  - @description Normalizes a raw API task record into a typed UI task model
  */
  fromApi(raw: RawTaskRecord): TaskItem {
    return {
      id: raw.id,
      areaId: raw.areaId ?? '',
      goalId: raw.goalId ?? null,
      title: raw.title ?? 'Untitled Task',
      description: raw.description ?? '',
      status: raw.status ?? 'now',
      motivation: raw.motivation ?? null,
      eisenhowerQuadrant: raw.eisenhowerQuadrant ?? null,
      plannedDate: raw.plannedDate ?? null,
      priority: raw.priority ?? 0,
      urgencyScore: raw.urgencyScore ?? raw.priority ?? 0,
      estimateMinutes: raw.estimateMinutes ?? null,
      progressPercent: raw.progressPercent ?? 0,
      recurrenceRule: raw.recurrenceRule ?? null,
      scheduledDate: raw.scheduledDate ?? null,
      justCameUp: raw.justCameUp ?? false,
      isPinned: raw.isPinned ?? false,
      isCompleted: raw.isCompleted ?? false,
      completedAt: raw.completedAt ?? null
    };
  },

  /**
  - @author arefin
  - @description Builds a create payload for the Tasks API
  */
  toCreatePayload(values: TaskFormValues, sortOrder: number): Record<string, unknown> {
    return {
      areaId: values.areaId,
      goalId: values.goalId || null,
      title: values.title.trim(),
      description: values.description?.trim() || null,
      extractedLinksJson: null,
      status: values.status,
      motivation: values.motivation,
      eisenhowerQuadrant: values.eisenhowerQuadrant,
      isImportant: values.eisenhowerQuadrant === 'do_now' || values.eisenhowerQuadrant === 'do_later',
      isUrgent: values.eisenhowerQuadrant === 'do_now' || values.eisenhowerQuadrant === 'delegate',
      plannedDate: values.plannedDate || null,
      priority: values.priority,
      agedFromAt: Date.now(),
      estimateMinutes: values.estimateMinutes,
      progressPercent: values.progressPercent,
      scheduledDate: values.scheduledDate || null,
      surfacedAt: null,
      justCameUp: false,
      isPinned: false,
      isCompleted: false,
      completedAt: null,
      recurrenceRule: values.recurrenceRule,
      source: null,
      sourceId: null,
      sortOrder,
      isEncrypted: false,
      encryptionNonce: null
    };
  },

  /**
  - @author arefin
  - @description Builds a partial update payload for the Tasks API
  */
  toUpdatePayload(values: TaskFormValues): Record<string, unknown> {
    return {
      areaId: values.areaId,
      goalId: values.goalId || null,
      title: values.title.trim(),
      description: values.description?.trim() || null,
      status: values.status,
      motivation: values.motivation,
      eisenhowerQuadrant: values.eisenhowerQuadrant,
      plannedDate: values.plannedDate || null,
      priority: values.priority,
      estimateMinutes: values.estimateMinutes,
      progressPercent: values.progressPercent,
      recurrenceRule: values.recurrenceRule,
      scheduledDate: values.scheduledDate || null
    };
  },

  /**
  - @author arefin
  - @description Groups tasks into ordered workflow sections based on the active Area methodology
  */
  groupByWorkflow(tasks: TaskItem[], workflow: WorkflowType): TaskSectionBucket[] {
    const sections = WORKFLOW_SECTIONS[workflow] ?? WORKFLOW_SECTIONS.now_later;
    const today = todayIsoDate();
    const tomorrowDate = new Date();
    tomorrowDate.setDate(tomorrowDate.getDate() + 1);
    const tomorrow = tomorrowDate.toISOString().slice(0, 10);

    return sections.map((section) => {
      const matched = tasks.filter((task) => {
        if (workflow === 'priority_list') return !task.isCompleted;
        if (workflow === 'must_should_want') {
          if (section.key === 'later') return task.status === 'later';
          return task.status !== 'later' && (task.motivation ?? 'must') === section.key;
        }
        if (workflow === 'eisenhower') {
          return (task.eisenhowerQuadrant ?? 'do_now') === section.key;
        }
        if (workflow === 'plan_your_days') {
          if (section.key === 'today') return task.plannedDate === today || (!task.plannedDate && task.status === 'now');
          if (section.key === 'tomorrow') return task.plannedDate === tomorrow;
          if (section.key === 'upcoming') return Boolean(task.plannedDate && task.plannedDate > tomorrow);
          return task.status === 'later';
        }
        return task.status === section.key || (section.key === 'next' && task.status === 'now');
      });

      return {
        key: section.key,
        label: section.label,
        tasks: matched
      };
    });
  }
};
