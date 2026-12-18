import { apiRequest, jsonBody } from '@core/services/api.service';
import { todayIsoDate } from '@shared/formatters/date';
import type { HabitItem, HabitGroupItem, WellbeingSummary } from './habits.model';

export const habitsApiService = {
  /**
  - @author arefin
  - @description Fetches the multi-day habit matrix grouped by Habit Groups
  */
  async getMatrix(days = 10, offset = 0): Promise<{ dates: string[]; groups: HabitGroupItem[] }> {
    const today = todayIsoDate();
    const dates = Array.from({ length: days }, (_, i) => {
      const day = new Date(today);
      day.setUTCDate(day.getUTCDate() - offset - days + 1 + i);
      return day.toISOString().slice(0, 10);
    });
    type Row = Omit<HabitItem, 'period' | 'polarity' | 'logsByDate'> & {
      period: string; polarity: string; logs: { logDate: string; count: number; status: string }[];
    };
    const result = await apiRequest<{ groups: { groupId: string | null; name: string; habits: Row[] }[] }>(
      `/habit-analytics/matrix?startDate=${dates[0]}&endDate=${dates.at(-1)}&today=${today}`
    );
    return { dates, groups: result.groups.map(group => ({
      id: group.groupId, name: group.name,
      habits: group.habits.map(habit => ({
        ...habit, groupId: group.groupId,
        period: habit.period === 'week' ? 'weekly' : 'daily',
        polarity: habit.polarity === 'bad' ? 'negative' : 'positive',
        logsByDate: Object.fromEntries(habit.logs.map(log => [log.logDate, log]))
      }))
    })) };

  },

  /**
  - @author arefin
  - @description Fetches comparative Mood, Energy, Stress, and Emotions analytics
  */
  async getWellbeingSummary(timeframe: string): Promise<WellbeingSummary> {
    type Metric = { currentAverage: number | null; deltaPercent: number | null };
    const data = await apiRequest<{ mood: Metric; energy: Metric; stress: Metric; mostCommonEmotions: {slug: string; count: number}[] }>(
      `/habit-analytics/wellbeing/summary?timeframe=${encodeURIComponent(timeframe)}`
    );
    return {
      moodAverage: data.mood.currentAverage ?? 0, moodDeltaPercent: data.mood.deltaPercent ?? 0,
      energyAverage: data.energy.currentAverage ?? 0, energyDeltaPercent: data.energy.deltaPercent ?? 0,
      stressAverage: data.stress.currentAverage ?? 0, stressDeltaPercent: data.stress.deltaPercent ?? 0,
      topEmotions: data.mostCommonEmotions.map(({slug, count}) => ({emotion: slug, count}))
    };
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
