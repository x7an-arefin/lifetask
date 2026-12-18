import { apiRequest, jsonBody } from '@core/services/api.service';
import type { DayTimelineData, RawTaskRecord, TaskSubtaskItem } from './tasks.model';

export const tasksApiService = {
  async removeSubtask(id: string): Promise<void> {
    await apiRequest(`/task-subtasks/${id}`, { method: 'DELETE' });
  },

  /**
  - @author arefin
  - @description Fetches prioritized tasks and WIP limit telemetry for an optional Area
  */
  async listPrioritized(areaId?: string): Promise<{
    items: RawTaskRecord[];
    wipWarning: boolean;
    wipLimit: number;
    activeCount: number;
  }> {
    const query = areaId ? `&areaId=${encodeURIComponent(areaId)}` : '';
    const response = await apiRequest<{
      items?: RawTaskRecord[];
      wipWarning?: boolean;
      wipLimit?: number;
      activeCount?: number;
    }>(`/task-workflows/prioritized?limit=100${query}`);
    return {
      items: response.items ?? [],
      wipWarning: response.wipWarning ?? false,
      wipLimit: response.wipLimit ?? 0,
      activeCount: response.activeCount ?? 0
    };
  },

  /**
  - @author arefin
  - @description Fetches completed tasks for the historical Logbook view
  */
  async listLogbook(areaId?: string): Promise<RawTaskRecord[]> {
    const query = areaId ? `&areaId=${encodeURIComponent(areaId)}` : '';
    const response = await apiRequest<{ items?: RawTaskRecord[] }>(`/task-workflows/logbook?limit=100${query}`);
    return response.items ?? [];
  },

  /**
  - @author arefin
  - @description Creates a new task record
  */
  async create(payload: Record<string, unknown>): Promise<RawTaskRecord> {
    return apiRequest<RawTaskRecord>('/tasks', {
      method: 'POST',
      body: jsonBody(payload)
    });
  },

  /**
  - @author arefin
  - @description Updates an existing task record
  */
  async update(id: string, payload: Record<string, unknown>): Promise<RawTaskRecord> {
    return apiRequest<RawTaskRecord>(`/tasks/${id}`, {
      method: 'PATCH',
      body: jsonBody(payload)
    });
  },

  /**
  - @author arefin
  - @description Marks a task as completed via the workflow completion endpoint
  */
  async complete(id: string): Promise<void> {
    await apiRequest(`/task-workflows/tasks/${id}/complete`, { method: 'POST', body: jsonBody({ completed: true }) });
  },

  /**
  - @author arefin
  - @description Duplicates an existing task
  */
  async duplicate(id: string): Promise<RawTaskRecord> {
    return apiRequest<RawTaskRecord>(`/task-workflows/tasks/${id}/duplicate`, { method: 'POST', body: jsonBody({}) });
  },

  /**
  - @author arefin
  - @description Deletes a task record by identifier
  */
  async remove(id: string): Promise<void> {
    await apiRequest(`/tasks/${id}`, { method: 'DELETE' });
  },

  /**
  - @author arefin
  - @description Switches an Area's prioritization workflow non-destructively
  */
  async switchWorkflow(areaId: string, workflow: string): Promise<void> {
    await apiRequest(`/task-workflows/areas/${areaId}/switch-workflow`, {
      method: 'POST',
      body: jsonBody({ workflow })
    });
  },

  /**
  - @author arefin
  - @description Lists subtasks belonging to a specific task
  */
  async listSubtasks(taskId: string): Promise<TaskSubtaskItem[]> {
    const response = await apiRequest<{ items?: TaskSubtaskItem[] }>(
      `/task-subtasks?taskId=${encodeURIComponent(taskId)}&limit=50`
    );
    return (response.items ?? []).filter((item) => item.taskId === taskId);
  },

  /**
  - @author arefin
  - @description Creates a subtask inside a parent task
  */
  async createSubtask(taskId: string, title: string, sortOrder: number): Promise<TaskSubtaskItem> {
    return apiRequest<TaskSubtaskItem>('/task-subtasks', {
      method: 'POST',
      body: jsonBody({
        taskId,
        title,
        isCompleted: false,
        completedAt: null,
        sortOrder,
        isEncrypted: false,
        encryptionNonce: null
      })
    });
  },

  /**
  - @author arefin
  - @description Toggles completion state on a subtask
  */
  async toggleSubtask(subtaskId: string, isCompleted: boolean): Promise<TaskSubtaskItem> {
    return apiRequest<TaskSubtaskItem>(`/task-subtasks/${subtaskId}`, {
      method: 'PATCH',
      body: jsonBody({
        isCompleted,
        completedAt: isCompleted ? Date.now() : null
      })
    });
  },

  /**
  - @author arefin
  - @description Fetches the daily planner timeline for the right-hand calendar drawer
  */
  async getDayPlan(date: string): Promise<DayTimelineData> {
    return apiRequest<DayTimelineData>(`/daily-planner/day?date=${encodeURIComponent(date)}`);
  },

  /**
  - @author arefin
  - @description Creates a time block on the daily calendar for a task
  */
  async createTimeBlock(task: { id: string; title: string; estimateMinutes: number | null }, blockDate: string, startMinute: number): Promise<void> {
    await apiRequest('/time-blocks', {
      method: 'POST',
      body: jsonBody({
        itemType: 'task',
        itemId: task.id,
        title: task.title,
        blockDate,
        startMinute,
        durationMinutes: task.estimateMinutes ?? 60,
        color: 'blue',
        status: 'scheduled',
        isEncrypted: false,
        encryptionNonce: null
      })
    });
  },

  /**
  - @author arefin
  - @description Logs or skips today's Next Habit directly from the calendar card
  */
  async trackNextHabit(habitId: string, status: 'completed' | 'skipped', date: string): Promise<void> {
    await apiRequest(`/habit-analytics/habits/${habitId}/track`, {
      method: 'POST',
      body: jsonBody({ logDate: date, skip: status === 'skipped', delta: 1 })
    });
  }
};
