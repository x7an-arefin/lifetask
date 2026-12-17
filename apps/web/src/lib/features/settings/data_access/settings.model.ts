export interface UserPreferencesModel {
  id?: string;
  appearance: string;
  defaultTaskTimeBlockMinutes: number;
  defaultFocusMinutes: number;
  wipLimit: number;
  highlightNextUrgent: boolean;
  showAreaBadges: boolean;
  timerBellEnabled: boolean;
  extractTaskLinks: boolean;
  dimSidebarWhenIdle: boolean;
  habitGridDensity: string;
  moodTimeframe: string;
  journalPinLocked: boolean;
  contactsPinLocked: boolean;
  syncMode: string;
  timezone: string;
}

export interface CalendarConnectionItem {
  id: string;
  provider: string;
  displayName: string;
  calendarUrl: string | null;
  isEnabled: boolean;
  syncMode: string;
}
