import type { WorkflowType } from '@features/areas';
import { normalizeWorkflowType } from '@features/areas/data_access/areas-transform.service';
import { extractMarkdownLinks } from '@shared/editor/markdown';
import { todayIsoDate } from '@shared/formatters/date';
import {
  WORKFLOW_SECTIONS,
  type RawTaskRecord,
  type TaskFormValues,
  type TaskItem,
  type TaskSectionBucket
} from './tasks.model';

/**
- @author arefin
- @description Parses stored extracted links JSON array with fallback extraction from task description
*/
function parseTaskLinks(rawJson: string | null | undefined, description: string): string[] {
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson);
      if (Array.isArray(parsed)) {
        return parsed.map(String).filter(Boolean);
      }
    } catch {
      return extractMarkdownLinks(description);
    }
  }
  return extractMarkdownLinks(description);
}

export const tasksTransformService = {
  /**
  - @author arefin
  - @description Normalizes a raw API task record into a typed UI task model
  */
  fromApi(raw: RawTaskRecord): TaskItem {
    const description = raw.description ?? '';
    return {
      id: raw.id,
      areaId: raw.areaId ?? '',
      goalId: raw.goalId ?? null,
      title: raw.title ?? 'Untitled Task',
      description,
      extractedLinks: parseTaskLinks(raw.extractedLinksJson, description),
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
    const description = values.description?.trim() || null;
    const links = description ? extractMarkdownLinks(description) : [];
    return {
      areaId: values.areaId,
      goalId: values.goalId || null,
      title: values.title.trim(),
      description,
      extractedLinksJson: links.length > 0 ? JSON.stringify(links) : null,
      status: values.status,
      motivation: values.motivation,
      eisenhowerQuadrant: values.eisenhowerQuadrant,
      isImportant:
        values.eisenhowerQuadrant === 'do_now' || values.eisenhowerQuadrant === 'do_later',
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
    const description = values.description?.trim() || null;
    const links = description ? extractMarkdownLinks(description) : [];
    return {
      areaId: values.areaId,
      goalId: values.goalId || null,
      title: values.title.trim(),
      description,
      extractedLinksJson: links.length > 0 ? JSON.stringify(links) : null,
      status: values.status,
      motivation: values.motivation,
      eisenhowerQuadrant: values.eisenhowerQuadrant,
      isImportant:
        values.eisenhowerQuadrant === 'do_now' || values.eisenhowerQuadrant === 'do_later',
      isUrgent: values.eisenhowerQuadrant === 'do_now' || values.eisenhowerQuadrant === 'delegate',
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
  groupByWorkflow(tasks: TaskItem[], workflow: WorkflowType | string): TaskSectionBucket[] {
    const normalized = normalizeWorkflowType(workflow);
    const sections = WORKFLOW_SECTIONS[normalized] ?? WORKFLOW_SECTIONS.now_later;
    const today = todayIsoDate();
    const tomorrowDate = new Date();
    tomorrowDate.setDate(tomorrowDate.getDate() + 1);
    const tomorrow = tomorrowDate.toISOString().slice(0, 10);

    return sections.map((section) => {
      const matched = tasks.filter((task) => {
        if (normalized === 'priority_list') return !task.isCompleted;
        if (normalized === 'must_should_want') {
          if (section.key === 'later') return task.status === 'later';
          return task.status !== 'later' && (task.motivation ?? 'must') === section.key;
        }
        if (normalized === 'eisenhower_matrix') {
          return (task.eisenhowerQuadrant ?? 'do_now') === section.key;
        }
        if (normalized === 'plan_your_days') {
          if (section.key === 'today') {
            return task.plannedDate === today || (!task.plannedDate && task.status === 'now');
          }
          if (section.key === 'tomorrow') return task.plannedDate === tomorrow;
          if (section.key === 'upcoming') {
            return Boolean(task.plannedDate && task.plannedDate > tomorrow);
          }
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
