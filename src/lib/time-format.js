import { getSettingsCache } from './user-settings';

export const DEFAULT_TZ = 'America/Toronto'; // Eastern — Montréal

export const TIMEZONES = [
  { id: 'America/Toronto', label: 'Eastern — Montréal/Toronto' },
  { id: 'America/Halifax', label: 'Atlantic — Halifax' },
  { id: 'America/Winnipeg', label: 'Central — Winnipeg' },
  { id: 'America/Edmonton', label: 'Mountain — Edmonton' },
  { id: 'America/Vancouver', label: 'Pacific — Vancouver' },
  { id: 'America/New_York', label: 'Eastern — New York' },
  { id: 'Europe/London', label: 'Europe — London' },
  { id: 'Europe/Paris', label: 'Europe — Paris' },
  { id: 'UTC', label: 'UTC' },
];

export function currentTimezone() {
  return getSettingsCache()?.timezone || DEFAULT_TZ;
}

// "17/07/26, 12:45" in the user's configured timezone.
export function formatTimestamp(iso, tz) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: tz || currentTimezone(),
      day: '2-digit', month: '2-digit', year: '2-digit',
      hour: '2-digit', minute: '2-digit', hour12: false
    }).format(d);
  } catch (e) {
    return '';
  }
}