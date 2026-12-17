/**
- @author arefin
- @description Formats a YYYY-MM-DD date string into a human-readable short date
*/
export function formatShortDate(isoDate: string | null | undefined): string {
  if (!isoDate) return '';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

/**
- @author arefin
- @description Formats a YYYY-MM-DD date string into an expressive editorial journal heading
*/
export function formatJournalHeading(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
}

/**
- @author arefin
- @description Formats a YYYY-MM string into a month and year heading
*/
export function formatMonthHeading(yearMonth: string): string {
  const parsed = new Date(`${yearMonth}-01T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return yearMonth;
  return parsed.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

/**
- @author arefin
- @description Formats minute-of-day integers into a 12-hour clock label
*/
export function formatMinutesToClock(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(1439, totalMinutes));
  const hours = Math.floor(clamped / 60);
  const minutes = clamped % 60;
  const suffix = hours >= 12 ? 'pm' : 'am';
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return minutes === 0 ? `${hour12}${suffix}` : `${hour12}:${minutes.toString().padStart(2, '0')}${suffix}`;
}

/**
- @author arefin
- @description Returns today's local date in YYYY-MM-DD format
*/
export function todayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
- @author arefin
- @description Computes a human-readable relative days label from a Unix millisecond timestamp
*/
export function formatDaysAgo(timestampMs: number | null | undefined): string {
  if (!timestampMs) return 'Never';
  const diffDays = Math.floor((Date.now() - timestampMs) / 86_400_000);
  if (diffDays <= 0) return 'Today';
  if (diffDays === 1) return '1 day ago';
  return `${diffDays} days ago`;
}
