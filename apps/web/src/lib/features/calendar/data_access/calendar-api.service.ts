import { apiRequest, jsonBody } from '@core/services/api.service';
import type { DayPlanModel, RawDayPlanResponse, TimeBlockItem } from './calendar.model';
import { calendarTransformService } from './calendar-transform.service';

export const calendarApiService = {
  /**
  - @author arefin
  - @description Updates an existing scheduled time block
  */
  async updateTimeBlock(id: string, payload: Record<string, unknown>): Promise<void> {
    await apiRequest(`/time-blocks/${id}`, { method: 'PATCH', body: jsonBody(payload) });
  },

  /**
  - @author arefin
  - @description Fetches the unified daily schedule, external events, and Next Habit card
  */
  async getDay(date: string): Promise<DayPlanModel> {
    const raw = await apiRequest<RawDayPlanResponse>(`/daily-planner/day?date=${encodeURIComponent(date)}`);
    return calendarTransformService.fromApiDay(raw, date);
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
  },

  /**
  - @author arefin
  - @description Spawns a linked Markdown meeting note attached to a calendar event
  */
  async spawnMeetingNote(
    eventId: string,
    payload: { title?: string; templateId?: string } = {}
  ): Promise<{ noteId: string; title: string }> {
    return apiRequest<{ noteId: string; title: string }>(
      `/daily-planner/events/${eventId}/meeting-note`,
      {
        method: 'POST',
        body: jsonBody(payload)
      }
    );
  }
};
