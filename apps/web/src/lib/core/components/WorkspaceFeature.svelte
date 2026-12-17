<script lang="ts">
  import AppIcon from "$lib/shared/components/AppIcon.svelte";
  import { onMount } from 'svelte';
  import { apiRequest, jsonBody } from '@core/services/api.service';
  type Field = { key: string; label: string; type?: string; required?: boolean; placeholder?: string };
  type RecordItem = Record<string, unknown> & { id: string };
  let { endpoint, title, eyebrow, description, icon, fields }: { endpoint: string; title: string; eyebrow: string; description: string; icon: string; fields: Field[] } = $props();
  let records = $state<RecordItem[]>([]);
  let areas = $state<Array<{ id: string; name: string; workflow?: string }>>([]);
  let selectedAreaId = $state('');
  let busy = $state(true);
  let saving = $state(false);
  let error = $state('');
  let open = $state(false);
  let editingId = $state<string | null>(null);
  let search = $state('');
  let focusMessage = $state('');
  let wipWarning = $state(false);
  let wipLimit = $state(0);
  let activeCount = $state(0);
  let draft = $state<Record<string, string>>({});
  type Subtask = { id: string; taskId: string; title: string; isCompleted: boolean; completedAt: number | null; sortOrder: number };
  let subtaskTaskId = $state('');
  let subtaskItems = $state<Subtask[]>([]);
  let subtaskDraft = $state('');
  let goalProgress = $state<Record<string, { totalTasks: number; completedTasks: number; progressPercent: number }>>({});

  /**
  - @author arefin
  - @description Loads the authenticated module records and presents API failures accessibly
  */
  async function refresh() {
    busy = true;
    error = '';
    try {
      if (endpoint === 'tasks' || endpoint === 'goals') {
        const areaResult = await apiRequest<{ items?: Array<{ id: string; name: string; workflow?: string }> }>('/areas?limit=100');
        areas = areaResult.items ?? [];
        if (!selectedAreaId && areas.length) selectedAreaId = areas[0].id;
      }
      const query = endpoint === 'tasks' && selectedAreaId ? `&areaId=${encodeURIComponent(selectedAreaId)}` : '';
      const path = endpoint === 'tasks' ? `/task-workflows/prioritized?limit=100${query}` : `/${endpoint}?limit=100`;
      const result = await apiRequest<{ items?: RecordItem[]; wipWarning?: boolean; wipLimit?: number; activeCount?: number }>(path);
      records = result.items ?? [];
      wipWarning = result.wipWarning ?? false;
      wipLimit = result.wipLimit ?? 0;
      activeCount = result.activeCount ?? records.length;
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Unable to load your data.';
    } finally {
      busy = false;
    }
  }

  /**
  - @author arefin
  - @description Builds the backend payload with safe defaults for optional schema fields
  */
  function payload() {
    const value: Record<string, unknown> = {};
    if (editingId) {
      for (const field of fields) {
        const entry = draft[field.key]?.trim() ?? '';
        value[field.key] = field.type === 'number' ? (entry ? Number(entry) : null) : (entry || null);
      }
      if (endpoint === 'tasks' || endpoint === 'goals') value.areaId = draft.areaId;
      return value;
    }
    for (const field of fields) {
      const entry = draft[field.key]?.trim() ?? '';
      if (field.type === 'number') value[field.key] = entry ? Number(entry) : 0;
      else value[field.key] = entry || (field.required ? '' : null);
    }
    const defaults: Record<string, unknown> = { description: null, icon: null, color: 'violet', workflow: 'now_later', defaultSection: 'now', wipLimit: null, showBadgeCount: true, isInbox: false, isArchived: false, sortOrder: records.length, isEncrypted: false, encryptionNonce: null, goalId: null, extractedLinksJson: null, status: 'now', motivation: null, eisenhowerQuadrant: null, isImportant: false, isUrgent: false, plannedDate: null, priority: 0, agedFromAt: Date.now(), estimateMinutes: null, progressPercent: 0, scheduledDate: null, surfacedAt: null, justCameUp: true, isPinned: false, isCompleted: false, completedAt: null, recurrenceRule: null, source: null, sourceId: null, areaId: null, period: 'daily', trackingMode: 'binary', targetCount: 1, polarity: 'positive', daysOfWeek: '127', scheduledTime: null, timeNeededMinutes: null, reminderTimesJson: null, currentStreak: 0, recordStreak: 0, groupId: null, entryDate: new Date().toISOString().slice(0, 10), yearMonth: new Date().toISOString().slice(0, 7), year: String(new Date().getFullYear()), title: '', content: '', isHappyMemory: false, happyMemoryExcerpt: null, templateId: null, wordCount: 0, notebookId: null, sortBy: 'updatedAt', sortOrderDir: 'desc', isPinLocked: false, pinHash: null, tagsJson: '[]', isTemplate: false, isDefault: false, calendarEventId: null, firstName: '', lastName: null, nickname: null, avatarFileId: null, avatarColor: 'violet', category: 'friend', intention: 'stay-in-touch', reconnectCadence: null, reconnectIntervalDays: null, lastConnectedAt: null, nextReconnectAt: null, birthday: null, customFieldsJson: '{}', phone: null, email: null, memory: null, itemType: 'task', itemId: null, blockDate: new Date().toISOString().slice(0, 10), startMinute: 540, durationMinutes: 25, colorId: 'violet', isAllDay: false, revision: 1, lastPromotedTarget: null, lastPromotedId: null, lastPromotedAt: null, moodScore: null, energyScore: null, stressScore: null, emotionsJson: '[]', note: null };
    const result = { ...defaults, ...value };
    if (endpoint === 'tasks' || endpoint === 'goals') result.areaId = draft.areaId || areas[0]?.id || '';
    if (endpoint === 'tasks' && typeof result.title === 'string') result.title = result.title.trim();
    if (endpoint === 'journal-entries' || endpoint === 'notes') result.wordCount = String(result.content ?? '').trim().split(/\s+/).filter(Boolean).length;
    return result;
  }

  /**
  - @author arefin
  - @description Opens a new-record sheet with sensible workflow defaults for its domain
  */
  function beginCreate() {
    editingId = null;
    draft = {};
    if (endpoint === 'areas') draft.workflow = 'now-later';
    if (endpoint === 'goals') draft.status = 'active';
  }

  /**
  - @author arefin
  - @description Opens the form sheet with the selected record's editable values
  */
  function editRecord(record: RecordItem) {
    editingId = record.id;
    draft = Object.fromEntries(fields.map((field) => [field.key, record[field.key] == null ? '' : String(record[field.key])])) as Record<string, string>;
    if (endpoint === 'tasks' || endpoint === 'goals') draft.areaId = String(record.areaId ?? '');
    open = true;
  }

  /**
  - @author arefin
  - @description Submits a new or edited record and refreshes the collection
  */
  async function createRecord(event: SubmitEvent) {
    event.preventDefault();
    saving = true;
    error = '';
    try {
      await apiRequest(editingId ? `/${endpoint}/${editingId}` : `/${endpoint}`, { method: editingId ? 'PATCH' : 'POST', body: jsonBody(payload()) });
      open = false;
      draft = {};
      editingId = null;
      await refresh();
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Unable to save this item.';
    } finally {
      saving = false;
    }
  }

  /**
  - @author arefin
  - @description Removes a record from the API and reloads the module collection
  */
  async function removeRecord(id: string) {
    if (!confirm('Delete this item? This cannot be undone.')) return;
    try {
      await apiRequest(`/${endpoint}/${id}`, { method: 'DELETE' });
      await refresh();
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Unable to delete this item.';
    }
  }

  /**
  - @author arefin
  - @description Updates a record completion state through the module API
  */
  async function toggleRecord(record: RecordItem) {
    try {
      await apiRequest(endpoint === 'tasks' ? `/task-workflows/tasks/${record.id}/complete` : `/${endpoint}/${record.id}`, { method: endpoint === 'tasks' ? 'POST' : 'PATCH', body: jsonBody(endpoint === 'tasks' ? { completed: !record.isCompleted } : { isCompleted: !record.isCompleted, completedAt: record.isCompleted ? null : Date.now() }) });
      await refresh();
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Unable to update this item.';
    }
  }

  /**
  - @author arefin
  - @description Defers a task to a user-selected ISO date with the workflow API
  */
  async function deferRecord(record: RecordItem) {
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const scheduledDate = prompt('Bring this task back on which date? Use YYYY-MM-DD.', tomorrow);
    if (!scheduledDate) return;
    try {
      await apiRequest(`/task-workflows/tasks/${record.id}/defer`, { method: 'POST', body: jsonBody({ scheduledDate }) });
      await refresh();
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Unable to defer this task.';
    }
  }

  /**
  - @author arefin
  - @description Pins or unpins a task using its API record state
  */
  async function togglePin(record: RecordItem) {
    try {
      await apiRequest(`/tasks/${record.id}`, { method: 'PATCH', body: jsonBody({ isPinned: !record.isPinned }) });
      await refresh();
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Unable to update this task.';
    }
  }

  /**
  - @author arefin
  - @description Duplicates a task and its subtasks through the workflow API
  */
  async function duplicateRecord(record: RecordItem) {
    try {
      await apiRequest(`/task-workflows/tasks/${record.id}/duplicate`, { method: 'POST' });
      await refresh();
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Unable to duplicate this task.';
    }
  }

  /**
  - @author arefin
  - @description Records a relationship check-in and optional memory through the CRM workflow API
  */
  async function reconnectRecord(record: RecordItem) {
    const memoryContent = prompt('Would you like to remember anything from this check-in?');
    try {
      await apiRequest(`/crm-actions/contacts/${record.id}/reconnect`, { method: 'POST', body: jsonBody({ kind: 'checkin', isHappyMemory: false, isEncrypted: false, ...(memoryContent ? { memoryContent } : {}) }) });
      await refresh();
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'The relationship check-in could not be saved.';
    }
  }

  /**
  - @author arefin
  - @description Starts a cloud-synced focus session for the selected task
  */
  async function startFocus(record: RecordItem) {
    try {
      await apiRequest('/task-workflows/focus/start', { method: 'POST', body: jsonBody({ taskId: record.id, durationMinutes: 25 }) });
      focusMessage = `Focus session started for ${String(record.title ?? 'your task')}.`;
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Unable to start the focus timer.';
    }
  }

  /**
  - @author arefin
  - @description Publishes a read-only note snapshot and shows its public share URL
  */
  async function publishNote(record: RecordItem) {
    if (!confirm('Create a read-only public link for this note? Anyone with the link can view its snapshot.')) return;
    try {
      const result = await apiRequest<{ shareSlug?: string; slug?: string; share?: { slug?: string }; url?: string }>('/shared-notes/publish', { method: 'POST', body: jsonBody({ noteId: record.id, title: String(record.title ?? ''), content: String(record.content ?? ''), expiresAt: null }) });
      const slug = result.shareSlug ?? result.slug ?? result.share?.slug;
      const url = result.url ?? (slug ? `${location.origin}/shared-notes/${slug}` : 'The link was created. Find it in shared note management.');
      if (slug || result.url) await navigator.clipboard.writeText(url);
      alert(slug || result.url ? `Read-only share link copied: ${url}` : url);
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'This note could not be shared.';
    }
  }

  /**
  - @author arefin
  - @description Loads child tasks for a selected task using the task subtask search facade
  */
  async function loadSubtasks(taskId: string) {
    subtaskTaskId = taskId;
    subtaskDraft = '';
    try {
      const result = await apiRequest<{ items?: Subtask[] }>(`/task-subtasks/search?taskId=${encodeURIComponent(taskId)}&limit=100&sort=sortOrder&order=asc`);
      subtaskItems = result.items ?? [];
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Task steps could not be loaded.';
    }
  }

  /**
  - @author arefin
  - @description Creates a new task subtask and refreshes the selected task checklist
  */
  async function createSubtask(taskId: string) {
    const title = subtaskDraft.trim();
    if (!title) return;
    saving = true;
    try {
      await apiRequest('/task-subtasks', { method: 'POST', body: jsonBody({ taskId, parentSubtaskId: null, title, isCompleted: false, completedAt: null, sortOrder: subtaskItems.length, isEncrypted: false, encryptionNonce: null }) });
      await loadSubtasks(taskId);
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'The task step could not be created.';
    } finally {
      saving = false;
    }
  }

  /**
  - @author arefin
  - @description Toggles completion for a task subtask and refreshes the checklist
  */
  async function toggleSubtask(subtask: Subtask) {
    try {
      await apiRequest(`/task-subtasks/${subtask.id}`, { method: 'PATCH', body: jsonBody({ isCompleted: !subtask.isCompleted, completedAt: subtask.isCompleted ? null : Date.now() }) });
      await loadSubtasks(subtask.taskId);
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'The task step could not be updated.';
    }
  }

  /**
  - @author arefin
  - @description Deletes a task subtask after confirmation and refreshes its checklist
  */
  async function deleteSubtask(subtask: Subtask) {
    if (!confirm('Delete this task step?')) return;
    try {
      await apiRequest(`/task-subtasks/${subtask.id}`, { method: 'DELETE' });
      await loadSubtasks(subtask.taskId);
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'The task step could not be deleted.';
    }
  }

  /**
  - @author arefin
  - @description Loads computed goal task progress and caches it for the current view
  */
  async function loadGoalProgress(goalId: string) {
    try {
      const progress = await apiRequest<{ totalTasks: number; completedTasks: number; progressPercent: number }>(`/task-workflows/goals/${goalId}/progress`);
      goalProgress = { ...goalProgress, [goalId]: progress };
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'Goal progress could not be loaded.';
    }
  }

  /**
  - @author arefin
  - @description Deletes a goal while explicitly preserving or removing its remaining tasks
  */
  async function deleteGoal(goalId: string) {
    const removeTasks = confirm('Delete this goal and its remaining tasks? Choose Cancel to keep tasks and remove only the goal.');
    if (!confirm(removeTasks ? 'Confirm deletion of the goal and its tasks?' : 'Confirm deletion of the goal while keeping its tasks?')) return;
    try {
      await apiRequest(`/task-workflows/goals/${goalId}/delete`, { method: 'POST', body: jsonBody({ taskAction: removeTasks ? 'delete' : 'unset' }) });
      await refresh();
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'The goal could not be deleted.';
    }
  }

  onMount(refresh);
  let filtered = $derived(records.filter((record) => Object.values(record).some((value) => String(value ?? '').toLowerCase().includes(search.toLowerCase()))));
  let selectedWorkflow = $derived(areas.find((area) => area.id === selectedAreaId)?.workflow ?? 'now_later');

  /**
  - @author arefin
  - @description Switches the current task area without removing its existing task records
  */
  async function changeWorkflow(event: Event) {
    const workflow = (event.currentTarget as HTMLSelectElement).value;
    if (!selectedAreaId) return;
    try {
      await apiRequest(`/task-workflows/areas/${selectedAreaId}/switch-workflow`, { method: 'POST', body: jsonBody({ workflow }) });
      await refresh();
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'The workflow could not be changed.';
    }
  }

  /**
  - @author arefin
  - @description Filters task lists to the selected area and updates the WIP summary
  */
  async function changeArea(event: Event) {
    selectedAreaId = (event.currentTarget as HTMLSelectElement).value;
    await refresh();
  }
</script>

<svelte:head><title>{title} · LifeTask</title></svelte:head>
<div class="feature-page">
  <div class="feature-head"><div><div class="eyebrow">{eyebrow}</div><div class="title-row"><span class="feature-icon"><AppIcon name={icon} size={18} /></span><h1>{title}</h1></div><p>{description}</p></div><button class="create" onclick={() => { beginCreate(); open = true; }}><span>Create</span></button></div>
  {#if ['tasks','goals','habits','journal-entries','notes','contacts','wellbeing-checkins'].includes(endpoint)}<div class="security-warning"><span>!</span><p><strong>Encryption setup is still pending.</strong> Records are sent to the API without end-to-end encryption in this version. Avoid adding sensitive content until vault encryption is implemented.</p></div>{/if}
  <div class="toolbar"><label class="filter"><span><AppIcon name="search" /></span><input bind:value={search} placeholder="Search {title.toLowerCase()}" /></label>{#if endpoint === 'tasks'}<select class="task-filter" value={selectedAreaId} onchange={changeArea} aria-label="Task area">{#each areas as area}<option value={area.id}>{area.name}</option>{/each}</select><select class="task-filter workflow-filter" value={selectedWorkflow} onchange={changeWorkflow} aria-label="Prioritization workflow"><option value="now_later">Now / Later</option><option value="kanban">Kanban</option><option value="priority_list">Priority list</option><option value="plan_your_days">Plan your days</option><option value="must_should_want">Must / Should / Want</option><option value="eisenhower_matrix">Eisenhower matrix</option></select>{/if}<button class="filter-button" onclick={refresh}><AppIcon name="refresh" size={16} /> <span>Refresh</span></button><span class="count">{records.length} {records.length === 1 ? 'item' : 'items'}</span></div>
  {#if focusMessage}<div class="focus-message"><AppIcon name="memories" size={16} /> {focusMessage}</div>{/if}
  {#if endpoint === 'tasks' && wipWarning}<div class="wip-warning">You have {activeCount} active tasks against a WIP limit of {wipLimit}. A smaller focus can feel kinder.</div>{/if}
  {#if error}<div class="alert"><span>!</span><div><strong>Couldn't complete that request</strong><p>{error}. Check that the API is running and that you are signed in.</p><a href="/signin">Sign in or create an account</a></div></div>{/if}
  {#if busy}<div class="records">{#each [1,2,3,4] as item}<div class="skeleton-row"><i></i><span></span><b></b></div>{/each}</div>{:else if filtered.length}<div class="records">{#each filtered as record (record.id)}<article class="record-row"><div class="record-leading">{#if endpoint === 'tasks'}<button class:done={record.isCompleted} class="complete" aria-label="Toggle task completion" onclick={() => toggleRecord(record)}>{#if record.isCompleted}<AppIcon name="check" size={16} />{/if}</button>{:else}<span class="record-icon"><AppIcon name={icon} size={18} /></span>{/if}</div><div class="record-content"><strong class:crossed={record.isCompleted}>{String(record.title ?? record.name ?? `${record.firstName ?? ''} ${record.lastName ?? ''}`.trim() ?? 'Untitled')}</strong><span>{String(record.description ?? record.content ?? record.email ?? record.status ?? record.entryDate ?? 'Personal')}</span></div><div class="record-side">{#if record.priority !== undefined}<span class="priority">Priority {String(record.priority)}</span>{/if}{#if endpoint === 'goals'}<button class="edit" onclick={() => loadGoalProgress(record.id)}>Progress</button>{/if}{#if endpoint === 'notes'}<button class="edit" onclick={() => publishNote(record)}>Share</button>{/if}<button class="edit" aria-label="Edit item" onclick={() => editRecord(record)}>Edit</button>{#if endpoint === 'contacts'}<button class="edit" onclick={() => reconnectRecord(record)}>Check in</button>{/if}{#if endpoint === 'tasks'}<button class="edit" onclick={() => togglePin(record)}>{record.isPinned ? 'Unpin' : 'Pin'}</button><button class="edit" onclick={() => subtaskTaskId === record.id ? subtaskTaskId = '' : loadSubtasks(record.id)}>Steps</button><button class="edit" onclick={() => duplicateRecord(record)}>Duplicate</button>{#if !record.isCompleted}<button class="edit" onclick={() => deferRecord(record)}>Later</button>{/if}{/if}{#if endpoint === 'tasks' && !record.isCompleted}<button class="focus-button" onclick={() => startFocus(record)}><AppIcon name="play" size={14} /> Focus</button>{/if}<button class="delete" aria-label="Delete item" onclick={() => endpoint === 'goals' ? deleteGoal(record.id) : removeRecord(record.id)}><AppIcon name="close" /></button></div></article>{#if endpoint === 'goals' && goalProgress[record.id]}<div class="goal-progress"><span>{goalProgress[record.id].completedTasks} of {goalProgress[record.id].totalTasks} tasks complete</span><div><i style={`width:${goalProgress[record.id].progressPercent}%`}></i></div><b>{goalProgress[record.id].progressPercent}%</b></div>{/if}{#if endpoint === 'tasks' && subtaskTaskId === record.id}<section class="subtask-panel"><div class="subtask-list">{#each subtaskItems as subtask (subtask.id)}<div class="subtask-row"><button class:done={subtask.isCompleted} aria-label="Toggle step completion" onclick={() => toggleSubtask(subtask)}>{#if subtask.isCompleted}<AppIcon name="check" size={14} />{/if}</button><span class:crossed={subtask.isCompleted}>{subtask.title}</span><button class="subtask-delete" aria-label="Delete step" onclick={() => deleteSubtask(subtask)}><AppIcon name="close" size={14} /></button></div>{/each}</div><form class="subtask-create" onsubmit={(event) => { event.preventDefault(); createSubtask(record.id); }}><input bind:value={subtaskDraft} placeholder="Add a step" aria-label="New task step" /><button disabled={saving || !subtaskDraft.trim()}><AppIcon name="add" size={15} /> Add step</button></form></section>{/if}{/each}</div>{:else}<div class="empty"><div class="empty-icon"><AppIcon name={icon} size={24} /></div><h2>{search ? 'Nothing found just yet' : `A fresh start in ${title.toLowerCase()}`}</h2><p>{search ? 'Try another search to find what you need.' : 'Create your first item and make this space yours.'}</p>{#if !search}<button class="create" onclick={() => { beginCreate(); open = true; }}>Create {title.toLowerCase().replace(/s$/, '')}</button>{/if}</div>{/if}
</div>
{#if open}<div class="overlay" role="presentation" onclick={(event) => { if (event.target === event.currentTarget) open = false; }}><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" tabindex="-1"><header><div><span class="eyebrow">{editingId ? 'UPDATE YOUR WORKSPACE' : 'ADD TO YOUR WORKSPACE'}</span><h2 id="sheet-title">{editingId ? 'Edit' : 'Create'} {title.toLowerCase().replace(/s$/, '')}</h2><p>A small step toward what matters.</p></div><button class="close" aria-label="Close" onclick={() => open = false}><AppIcon name="close" /></button></header><form onsubmit={createRecord}><div class="form-body">{#if endpoint === 'tasks' || endpoint === 'goals'}<label class="form-field"><span>Area *</span><select bind:value={draft.areaId} required><option value="">Choose an area</option>{#each areas as area}<option value={area.id}>{area.name}</option>{/each}</select></label>{/if}{#each fields as field}<label class="form-field"><span>{field.label}{field.required ? ' *' : ''}</span>{#if field.type === 'textarea'}<textarea bind:value={draft[field.key]} required={field.required} placeholder={field.placeholder ?? `Write ${field.label.toLowerCase()}…`}></textarea>{:else}<input bind:value={draft[field.key]} type={field.type ?? 'text'} required={field.required} placeholder={field.placeholder ?? `Add ${field.label.toLowerCase()}`} />{/if}</label>{/each}{#if endpoint === 'tasks' && !areas.length}<p class="form-hint">Create an Area first, then add tasks to it.</p>{/if}</div><footer><button type="button" class="cancel" onclick={() => open = false}>Cancel</button><button class="submit" disabled={saving}>{saving ? 'Saving…' : editingId ? 'Save changes' : 'Create'}</button></footer></form></div></div>{/if}

<style>
.goal-progress{display:flex;align-items:center;gap:10px;padding:9px 18px 11px 57px;background:#151720;border-bottom:1px solid #292b35;color:#a6a7b4;font-size:9px}.goal-progress>span{min-width:140px}.goal-progress>div{height:5px;flex:1;overflow:hidden;border-radius:5px;background:#30313d}.goal-progress>div>i{display:block;height:100%;background:#8882ef}.goal-progress>b{color:#c8c4ff}.subtask-panel{padding:10px 18px 14px 56px;background:#151720;border-bottom:1px solid #292b35}.subtask-row{display:flex;align-items:center;gap:10px;min-height:34px;color:#d1d0dc;font-size:10px}.subtask-row>button:first-child{width:19px;height:19px;display:grid;place-items:center;border:1px solid #555765;border-radius:50%;background:transparent;color:white}.subtask-row>button.done{background:#7771de;border-color:#7771de}.subtask-row>span{flex:1}.subtask-row>span.crossed{text-decoration:line-through;color:#777986}.subtask-delete{border:0;background:transparent;color:#888a98}.subtask-create{display:flex;gap:7px;margin-top:7px}.subtask-create input{height:32px;min-width:0;flex:1;padding:0 9px;border:1px solid #353743;border-radius:6px;background:#20222c;color:#eee;font-size:10px}.subtask-create button{display:flex;align-items:center;gap:5px;border:1px solid #3d3b61;border-radius:6px;background:#27253c;color:#bcb8ff;padding:0 9px;font-size:9px}.subtask-create button:disabled{opacity:.5}.feature-page{max-width:1220px;margin:auto;padding:48px clamp(22px,5vw,72px)}.feature-head{display:flex;justify-content:space-between;align-items:flex-end;gap:20px;margin-bottom:30px}.eyebrow{font-size:10px;color:#858797;letter-spacing:.14em;font-weight:700}.title-row{display:flex;align-items:center;gap:13px;margin-top:13px}.title-row h1{font-size:34px;letter-spacing:-.04em;margin:0;font-weight:620}.feature-icon{width:40px;height:40px;display:grid;place-items:center;border-radius:12px;background:#292744;color:#aaa5ff;font-size:19px}.feature-head p{color:#9395a3;font-size:13px;margin:9px 0 0}.create{height:43px;padding:0 16px;background:#8580ee;color:white;border:0;border-radius:9px;font-size:12px;font-weight:650;box-shadow:0 5px 18px #7770ef28}.create:hover,.submit:hover{background:#9690ff}.security-warning{display:flex;gap:10px;align-items:flex-start;padding:11px 13px;margin-bottom:15px;background:#30281d;border:1px solid #59482d;border-radius:8px;color:#e8cc96}.security-warning>span{width:17px;height:17px;flex:0 0 auto;display:grid;place-items:center;border:1px solid #9b7944;border-radius:50%;font-size:9px}.security-warning p{margin:0;font-size:9px;line-height:1.5}.security-warning strong{font-weight:700}.toolbar{display:flex;align-items:center;gap:10px;margin-bottom:16px}.filter{height:40px;display:flex;align-items:center;gap:9px;padding:0 12px;background:#191b24;border:1px solid #2a2c37;border-radius:8px;flex:1;color:#9698a7}.filter input{border:0;background:transparent;outline:0;color:#eee;min-width:0;flex:1;font:inherit;font-size:11px}.task-filter{height:40px;max-width:150px;min-width:90px;padding:0 8px;background:#191b24;border:1px solid #2a2c37;border-radius:8px;color:#b8b9c5;font-size:9px}.workflow-filter{max-width:170px}.filter-button{height:40px;background:#191b24;border:1px solid #2a2c37;color:#b6b6c2;border-radius:8px;padding:0 12px;font-size:11px}.count{font-size:10px;color:#858797;margin-left:5px}.records{background:#191b24;border:1px solid #292b36;border-radius:13px;overflow:hidden}.record-row{min-height:73px;border-bottom:1px solid #292b35;padding:12px 17px;display:flex;align-items:center;gap:12px}.record-row:last-child{border:0}.record-leading{width:28px;display:grid;place-items:center}.complete{height:19px;width:19px;border:1px solid #5a5c6c;border-radius:50%;background:transparent;color:white;font-size:10px}.complete.done{background:#7771de;border-color:#7771de}.record-icon{color:#aaa5ff;font-size:17px}.record-content{flex:1;min-width:0}.record-content strong,.record-content span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.record-content strong{font-size:12px;font-weight:570}.record-content strong.crossed{text-decoration:line-through;color:#858796}.record-content span{font-size:10px;color:#838594;margin-top:6px}.record-side{display:flex;align-items:center;gap:15px}.priority{font-size:9px;color:#eac879}.edit{border:0;background:transparent;color:#9c99f1;font-size:9px;padding:6px}.focus-button{border:1px solid #403d67;background:#28263e;color:#b5b0ff;border-radius:6px;padding:5px 8px;font-size:9px;white-space:nowrap}.focus-message{padding:10px 13px;margin:0 0 13px;background:#25233a;border:1px solid #3d3962;border-radius:8px;color:#c6c0ff;font-size:10px}.wip-warning{padding:10px 13px;margin:0 0 13px;background:#2a2720;border:1px solid #55462e;border-radius:8px;color:#ebd19e;font-size:10px}.delete{border:0;background:transparent;color:#737584;font-size:20px;opacity:.7}.delete:hover{color:#f08e82}.empty{min-height:310px;display:flex;align-items:center;justify-content:center;flex-direction:column;background:#191b24;border:1px dashed #353743;border-radius:13px;text-align:center;padding:30px}.empty-icon{width:48px;height:48px;display:grid;place-items:center;background:#292744;color:#aaa5ff;border-radius:15px;font-size:22px}.empty h2{font-size:17px;margin:18px 0 6px}.empty p{font-size:11px;color:#9395a3;margin:0 0 18px}.skeleton-row{height:68px;display:flex;align-items:center;gap:13px;padding:15px;border-bottom:1px solid #282a34}.skeleton-row i,.skeleton-row span,.skeleton-row b{display:block;border-radius:7px;background:linear-gradient(90deg,#252732 25%,#30323e 50%,#252732 75%);background-size:200% 100%;animation:shimmer 1.2s infinite}.skeleton-row i{width:20px;height:20px;border-radius:50%}.skeleton-row span{height:10px;width:45%}.skeleton-row b{margin-left:auto;width:50px;height:10px}@keyframes shimmer{to{background-position:-200% 0}}.alert{display:flex;gap:13px;margin:0 0 16px;padding:15px;background:#2a2025;border:1px solid #54323a;border-radius:10px;color:#f1b0a9}.alert>span{height:20px;width:20px;border:1px solid #a65758;border-radius:50%;display:grid;place-items:center;font-size:11px}.alert strong{font-size:11px}.alert p{font-size:10px;color:#c2a0a0;margin:5px 0}.alert a{color:#d7a0ff;font-size:10px;text-decoration:none}.overlay{position:fixed;inset:0;background:#08090dbb;z-index:10;display:flex;justify-content:flex-end}.sheet{height:100%;width:min(100%,600px);background:#171922;border-left:1px solid #30323d;display:flex;flex-direction:column;box-shadow:-25px 0 70px #0005}.sheet>header{padding:29px 29px 20px;border-bottom:1px solid #2a2c37;display:flex;justify-content:space-between;align-items:flex-start}.sheet h2{font-size:21px;margin:8px 0 5px;letter-spacing:-.03em}.sheet header p{font-size:11px;color:#9294a3;margin:0}.close{border:0;background:transparent;color:#a2a3af;font-size:25px}.sheet form{display:flex;flex-direction:column;flex:1;min-height:0}.form-body{padding:22px 29px;overflow:auto;flex:1}.form-field{display:block;margin-bottom:18px}.form-field>span{display:block;font-size:11px;color:#bfc0cb;margin-bottom:8px}.form-field input,.form-field textarea,.form-field select{width:100%;padding:12px;border:1px solid #353743;border-radius:8px;background:#20222c;color:#f2f2f6;font:inherit;font-size:12px;outline:0}.form-field textarea{min-height:145px;resize:vertical}.form-field input:focus,.form-field textarea:focus{border-color:#8580ee}.form-field input::placeholder,.form-field textarea::placeholder{color:#737685}.form-hint{font-size:11px;color:#e6bf7e}.sheet footer{padding:15px 29px calc(15px + env(safe-area-inset-bottom));border-top:1px solid #2a2c37;display:flex;justify-content:flex-end;gap:10px;background:#171922}.cancel,.submit{height:42px;min-width:95px;border-radius:8px;font-size:11px;font-weight:600}.cancel{border:1px solid #383a46;background:transparent;color:#d0d0da}.submit{border:0;background:#8580ee;color:white}.submit:disabled{opacity:.65;cursor:wait}@media(max-width:600px){.feature-page{padding:33px 17px}.feature-head{align-items:flex-start}.title-row h1{font-size:28px}.feature-head p{max-width:250px;font-size:11px}.create{height:42px;padding:0 12px}.create span{display:none}.filter-button span{display:none}.sheet>header,.form-body{padding-left:19px;padding-right:19px}.sheet footer{padding-left:19px;padding-right:19px}.count{display:none}}
</style>
