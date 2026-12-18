import { apiRequest, jsonBody } from '@core/services/api.service';
import type { CalendarEventItem, NextHabitCard, TimeBlockItem } from './calendar.model';

export const calendarApiService = {
  async updateTimeBlock(id: string, payload: Record<string, unknown>): Promise<void> {
    await apiRequest(`/time-blocks/${id}`, { method: 'PATCH', body: jsonBody(payload) });
  },

  /**
  - @author arefin
  - @description Fetches the unified daily schedule, external events, and Next Habit card
  */
  async getDay(date: string): Promise<{
    events: CalendarEventItem[];
    timeBlocks: TimeBlockItem[];
    nextHabit: NextHabitCard | null;
  }> {
    return apiRequest(`/daily-planner/day?date=${encodeURIComponent(date)}`);
  },

  /**
  - @author arefin
  - @description Creates a new time block on the daily calendar
  */
  async createTimeBlock(payload: Record<string, unknown>): Promise<TimeBlockItem> {
    return apiRequest<TimeBlockItem>('/time-blocks', {
      method: 'POST',
      body: jsonBody(payload)
    });
  },

  /**
  - @author arefin
  - @description Deletes a scheduled time block
  */
  async deleteTimeBlock(id: string): Promise<void> {
    await apiRequest(`/time-blocks/${id}`, { method: 'DELETE' });
  },

  /**
  - @author arefin
  - @description Completes or skips today's Next Habit from the calendar panel
  */
  async trackHabit(habitId: string, status: 'completed' | 'skipped', logDate: string): Promise<void> {
    await apiRequest(`/habit-analytics/habits/${habitId}/track`, {
      method: 'POST',
      body: jsonBody({ logDate, skip: status === 'skipped', delta: 1 })
    });
  }
};
