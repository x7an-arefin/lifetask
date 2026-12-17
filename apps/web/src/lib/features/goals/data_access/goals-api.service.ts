import { apiRequest, jsonBody } from '@core/services/api.service';
import type { RawGoalRecord } from './goals.model';

export const goalsApiService = {
  /**
  - @author arefin
  - @description Fetches all goals for the authenticated workspace
  */
  async list(): Promise<RawGoalRecord[]> {
    const response = await apiRequest<{ items?: RawGoalRecord[] }>('/goals?limit=100');
    return response.items ?? [];
  },

  /**
  - @author arefin
  - @description Fetches completion progress metrics for a single goal
  */
  async getProgress(goalId: string): Promise<{ totalTasks: number; completedTasks: number; progressPercent: number }> {
    return apiRequest<{ totalTasks: number; completedTasks: number; progressPercent: number }>(
      `/task-workflows/goals/${goalId}/progress`
    );
  },

  /**
  - @author arefin
  - @description Creates a new Goal inside an Area of Life
  */
  async create(payload: Record<string, unknown>): Promise<RawGoalRecord> {
    return apiRequest<RawGoalRecord>('/goals', {
      method: 'POST',
      body: jsonBody(payload)
    });
  },

  /**
  - @author arefin
  - @description Updates an existing Goal record
  */
  async update(id: string, payload: Record<string, unknown>): Promise<RawGoalRecord> {
    return apiRequest<RawGoalRecord>(`/goals/${id}`, {
      method: 'PATCH',
      body: jsonBody(payload)
    });
  },

  /**
  - @author arefin
  - @description Deletes a Goal using either keep-tasks or delete-tasks lifecycle strategy
  */
  async safeDelete(id: string, deleteRemainingTasks: boolean): Promise<void> {
    await apiRequest(`/task-workflows/goals/${id}/delete`, {
      method: 'POST',
      body: jsonBody({ taskAction: deleteRemainingTasks ? 'delete' : 'unset' })
    });
  }
};
