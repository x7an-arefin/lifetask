import type { AreaFormValues, AreaItem, RawAreaRecord, WorkflowType } from './areas.model';

/**
- @author arefin
- @description Resolves the default section name for a given prioritization workflow
*/
function defaultSectionForWorkflow(workflow: WorkflowType): string {
  if (workflow === 'kanban') return 'next';
  if (workflow === 'must_should_want') return 'must';
  if (workflow === 'eisenhower') return 'do_now';
  if (workflow === 'plan_your_days') return 'today';
  if (workflow === 'priority_list') return 'active';
  return 'now';
}

export const areasTransformService = {
  /**
  - @author arefin
  - @description Normalizes a raw API area record into a clean UI model
  */
  fromApi(raw: RawAreaRecord): AreaItem {
    return {
      id: raw.id,
      name: raw.name ?? 'Untitled Area',
      description: raw.description ?? '',
      color: raw.color ?? 'blue',
      workflow: (raw.workflow as WorkflowType) ?? 'now_later',
      defaultSection: raw.defaultSection ?? 'now',
      wipLimit: raw.wipLimit ?? null,
      showBadgeCount: raw.showBadgeCount ?? true,
      isInbox: raw.isInbox ?? false,
      isArchived: raw.isArchived ?? false,
      sortOrder: raw.sortOrder ?? 0,
      createdAt: raw.createdAt ?? Date.now(),
      updatedAt: raw.updatedAt ?? Date.now()
    };
  },

  /**
  - @author arefin
  - @description Builds a create payload for the Areas API from validated form values
  */
  toCreatePayload(values: AreaFormValues, sortOrder: number): Record<string, unknown> {
    return {
      name: values.name.trim(),
      description: values.description?.trim() || null,
      icon: null,
      color: values.color,
      workflow: values.workflow,
      defaultSection: defaultSectionForWorkflow(values.workflow),
      wipLimit: values.wipLimit,
      showBadgeCount: values.showBadgeCount,
      isInbox: false,
      isArchived: false,
      sortOrder,
      isEncrypted: false,
      encryptionNonce: null
    };
  },

  /**
  - @author arefin
  - @description Builds a partial update payload for the Areas API from validated form values
  */
  toUpdatePayload(values: AreaFormValues): Record<string, unknown> {
    return {
      name: values.name.trim(),
      description: values.description?.trim() || null,
      color: values.color,
      workflow: values.workflow,
      defaultSection: defaultSectionForWorkflow(values.workflow),
      wipLimit: values.wipLimit,
      showBadgeCount: values.showBadgeCount
    };
  }
};
