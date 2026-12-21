import type { AreaFormValues, AreaItem, RawAreaRecord, WorkflowType } from './areas.model';

/**
- @author arefin
- @description Normalizes legacy or backend area workflow identifiers to canonical WorkflowType keys
*/
export function normalizeWorkflowType(workflow?: string | null): WorkflowType {
  if (workflow === 'eisenhower' || workflow === 'eisenhower_matrix') return 'eisenhower_matrix';
  if (
    workflow === 'kanban' ||
    workflow === 'priority_list' ||
    workflow === 'plan_your_days' ||
    workflow === 'must_should_want' ||
    workflow === 'now_later'
  ) {
    return workflow;
  }
  return 'now_later';
}

/**
- @author arefin
- @description Resolves the default section name for a given prioritization workflow
*/
function defaultSectionForWorkflow(workflow: WorkflowType): string {
  if (workflow === 'kanban') return 'next';
  if (workflow === 'must_should_want') return 'must';
  if (workflow === 'eisenhower_matrix') return 'do_now';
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
    const workflow = normalizeWorkflowType(raw.workflow);
    return {
      id: raw.id,
      name: raw.name ?? 'Untitled Area',
      description: raw.description ?? '',
      color: raw.color ?? 'blue',
      workflow,
      defaultSection: raw.defaultSection ?? defaultSectionForWorkflow(workflow),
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
    const workflow = normalizeWorkflowType(values.workflow);
    return {
      name: values.name.trim(),
      description: values.description?.trim() || null,
      icon: null,
      color: values.color,
      workflow,
      defaultSection: defaultSectionForWorkflow(workflow),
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
    const workflow = normalizeWorkflowType(values.workflow);
    return {
      name: values.name.trim(),
      description: values.description?.trim() || null,
      color: values.color,
      workflow,
      defaultSection: defaultSectionForWorkflow(workflow),
      wipLimit: values.wipLimit,
      showBadgeCount: values.showBadgeCount
    };
  }
};
