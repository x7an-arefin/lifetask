import { apiRequest, jsonBody } from '@core/services/api.service';
import type { HabitGroupItem, WellbeingSummary } from './habits.model';

export const habitsApiService = {
  /**
  - @author arefin
  - @description Fetches the multi-day habit matrix grouped by Habit Groups
  */
  async getMatrix(days = 10): Promise<{ dates: string[]; groups: HabitGroupItem[] }> {
    return apiRequest(`/habit-analytics/matrix?days=${days}`);
  },

  /**
  - @author arefin
  - @description Fetches comparative Mood, Energy, Stress, and Emotions analytics
  */
  async getWellbeingSummary(timeframe: string): Promise<WellbeingSummary> {
    return apiRequest(`/habit-analytics/wellbeing/summary?timeframe=${encodeURIComponent(timeframe)}`);
  },

  /**
  - @author arefin
  - @description Logs, increments, or undoes a habit completion cell for a specific date
  */
  async track(habitId: string, logDate: string, delta: number): Promise<void> {
    await apiRequest(`/habit-analytics/habits/${habitId}/track`, {
      method: 'POST',
      body: jsonBody({
        logDate,
        status: delta < 0 ? 'undo' : 'completed',
        delta
      })
    });
  },

  /**
  - @author arefin
  - @description Creates a new Habit definition
  */
  async create(payload: Record<string, unknown>): Promise<unknown> {
    return apiRequest('/habits', {
      method: 'POST',
      body: jsonBody(payload)
    });
  },

  /**
  - @author arefin
  - @description Updates an existing Habit definition
  */
  async update(id: string, payload: Record<string, unknown>): Promise<unknown> {
    return apiRequest(`/habits/${id}`, {
      method: 'PATCH',
      body: jsonBody(payload)
    });
  },

  /**
  - @author arefin
  - @description Deletes a Habit definition
  */
  async remove(id: string): Promise<void> {
    await apiRequest(`/habits/${id}`, { method: 'DELETE' });
  }
};
