/**
 * Timezone utility functions for converting timestamps to user's preferred timezone
 */

// Common timezone options for the dropdown
export const TIMEZONE_OPTIONS = [
  { value: 'UTC', label: 'UTC (Coordinated Universal Time)' },
  { value: 'America/New_York', label: 'Eastern Time (ET)' },
  { value: 'America/Chicago', label: 'Central Time (CT)' },
  { value: 'America/Denver', label: 'Mountain Time (MT)' },
  { value: 'America/Los_Angeles', label: 'Pacific Time (PT)' },
  { value: 'America/Toronto', label: 'Toronto (Eastern)' },
  { value: 'America/Vancouver', label: 'Vancouver (Pacific)' },
  { value: 'Europe/London', label: 'London (GMT/BST)' },
  { value: 'Europe/Paris', label: 'Paris (CET/CEST)' },
  { value: 'Europe/Berlin', label: 'Berlin (CET/CEST)' },
  { value: 'Europe/Rome', label: 'Rome (CET/CEST)' },
  { value: 'Europe/Madrid', label: 'Madrid (CET/CEST)' },
  { value: 'Europe/Amsterdam', label: 'Amsterdam (CET/CEST)' },
  { value: 'Europe/Zurich', label: 'Zurich (CET/CEST)' },
  { value: 'Asia/Tokyo', label: 'Tokyo (JST)' },
  { value: 'Asia/Shanghai', label: 'Shanghai (CST)' },
  { value: 'Asia/Hong_Kong', label: 'Hong Kong (HKT)' },
  { value: 'Asia/Singapore', label: 'Singapore (SGT)' },
  { value: 'Asia/Seoul', label: 'Seoul (KST)' },
  { value: 'Asia/Mumbai', label: 'Mumbai (IST)' },
  { value: 'Asia/Dubai', label: 'Dubai (GST)' },
  { value: 'Australia/Sydney', label: 'Sydney (AEST/AEDT)' },
  { value: 'Australia/Melbourne', label: 'Melbourne (AEST/AEDT)' },
  { value: 'Australia/Perth', label: 'Perth (AWST)' },
  { value: 'Pacific/Auckland', label: 'Auckland (NZST/NZDT)' },
];

/**
 * Convert a UTC timestamp to user's timezone
 * @param utcTimestamp - UTC timestamp (Date object or ISO string)
 * @param timezone - Target timezone (e.g., 'America/New_York')
 * @returns Formatted date string in user's timezone
 */
export function formatTimestampInTimezone(
  utcTimestamp: Date | string,
  timezone: string = 'UTC',
  options: Intl.DateTimeFormatOptions = {}
): string {
  const date = typeof utcTimestamp === 'string' ? new Date(utcTimestamp) : utcTimestamp;
  
  const defaultOptions: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZone: timezone
  };
  
  const formatOptions = { ...defaultOptions, ...options };
  
  try {
    return date.toLocaleString('en-US', formatOptions);
  } catch (error) {
    console.error('Error formatting timestamp:', error);
    return date.toLocaleString('en-US', { timeZone: 'UTC' });
  }
}

/**
 * Format signal timestamp using user's timezone preference
 */
export function formatSignalTimestamp(
  timestamp: string | Date | null,
  userTimezone: string = 'UTC'
): string {
  if (!timestamp) return 'Invalid Date';
  
  try {
    const date = typeof timestamp === 'string' ? new Date(timestamp) : timestamp;
    if (isNaN(date.getTime())) return 'Invalid Date';
    
    return formatTimestampInTimezone(date, userTimezone, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      timeZoneName: 'short'
    });
  } catch (error) {
    console.warn('Signal timestamp formatting error:', error);
    return 'Invalid Date';
  }
}

/**
 * Format time only (HH:MM) in user's timezone
 */
export function formatTimeInTimezone(
  utcTimestamp: Date | string,
  timezone: string = 'UTC'
): string {
  return formatTimestampInTimezone(utcTimestamp, timezone, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
}

/**
 * Format date only in user's timezone
 */
export function formatDateInTimezone(
  utcTimestamp: Date | string,
  timezone: string = 'UTC'
): string {
  return formatTimestampInTimezone(utcTimestamp, timezone, {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
}

/**
 * Get user's browser timezone
 */
export function getBrowserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch (error) {
    return 'UTC';
  }
}

/**
 * Check if a timezone string is valid
 */
export function isValidTimezone(timezone: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: timezone });
    return true;
  } catch (error) {
    return false;
  }
}