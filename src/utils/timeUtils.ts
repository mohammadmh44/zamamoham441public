export const MINUTES_IN_DAY = 1440;
export const MIN_TASK_STEP = 5;

/**
 * Snap minute value to nearest step (default 5 minutes), clamped within [min, max].
 */
export function snapMinutes(
  minutes: number,
  step: number = MIN_TASK_STEP,
  min: number = 0,
  max: number = MINUTES_IN_DAY
): number {
  const safeStep = Math.max(1, step);
  const snapped = Math.round(minutes / safeStep) * safeStep;
  return Math.max(min, Math.min(max, snapped));
}

/**
 * Format minutes from midnight (0..1440) as HH:MM (24h).
 * 1440 renders as "00:00" (end-of-day boundary) or "24:00" when explicit.
 */
export function formatMinutesToHHMM(minutes: number, show24ForEnd = false): string {
  const clamped = Math.max(0, Math.min(MINUTES_IN_DAY, Math.round(minutes)));
  if (clamped === MINUTES_IN_DAY) {
    return show24ForEnd ? '24:00' : '00:00';
  }
  const hrs = Math.floor(clamped / 60);
  const mins = clamped % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

/**
 * Format minutes according to user preference ('12h' AM/PM or '24h').
 * Example ('12h'): 0 -> "12:00 AM", 570 -> "9:30 AM", 780 -> "1:00 PM", 1440 -> "12:00 AM".
 */
export function formatMinutesToTime(
  minutes: number,
  timeFormat: '12h' | '24h' = '12h',
  show24ForEnd = false
): string {
  if (timeFormat === '24h') {
    return formatMinutesToHHMM(minutes, show24ForEnd);
  }
  const clamped = Math.max(0, Math.min(MINUTES_IN_DAY, Math.round(minutes)));
  const normalized = clamped === MINUTES_IN_DAY ? 0 : clamped;
  const hrs24 = Math.floor(normalized / 60);
  const mins = normalized % 60;
  const period = hrs24 >= 12 ? 'PM' : 'AM';
  const hrs12 = hrs24 % 12 === 0 ? 12 : hrs24 % 12;
  return `${hrs12}:${String(mins).padStart(2, '0')} ${period}`;
}

/**
 * Compact hour label for timeline ruler ticks (e.g., "12 AM", "1 PM" in 12h or "00:00" in 24h).
 */
export function formatHourAxisLabel(
  minutes: number,
  timeFormat: '12h' | '24h' = '12h'
): string {
  if (timeFormat === '24h') {
    return formatMinutesToHHMM(minutes, false);
  }
  const clamped = Math.max(0, Math.min(MINUTES_IN_DAY, Math.round(minutes)));
  const normalized = clamped === MINUTES_IN_DAY ? 0 : clamped;
  const hrs24 = Math.floor(normalized / 60);
  const period = hrs24 >= 12 ? 'PM' : 'AM';
  const hrs12 = hrs24 % 12 === 0 ? 12 : hrs24 % 12;
  return `${hrs12} ${period}`;
}

export function to12HourParts(minutes: number): {hour12: number; minute: number; period: 'AM' | 'PM'} {
  const clamped = Math.max(0, Math.min(MINUTES_IN_DAY - 1, Math.round(minutes)));
  const h24 = Math.floor(clamped / 60);
  const minute = clamped % 60;
  const period: 'AM' | 'PM' = h24 >= 12 ? 'PM' : 'AM';
  const hour12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return {hour12, minute, period};
}

export function from12HourParts(hour12: number, minute: number, period: 'AM' | 'PM'): number {
  let h24 = hour12 % 12;
  if (period === 'PM') h24 += 12;
  return Math.max(0, Math.min(MINUTES_IN_DAY - 5, h24 * 60 + minute));
}

/**
 * Parse "HH:MM" into minutes from 00:00.
 */
export function parseHHMMToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  if (h === 24 && m === 0) return MINUTES_IN_DAY;
  return Math.max(0, Math.min(MINUTES_IN_DAY, h * 60 + m));
}

/**
 * Format duration in Persian (e.g., "۲ ساعت و ۱۵ دقیقه", "۴۵ دقیقه", "۲ ساعت")
 */
export function formatDurationFa(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours === 0) {
    return `${toPersianDigits(mins)} دقیقه`;
  }
  if (mins === 0) {
    return `${toPersianDigits(hours)} ساعت`;
  }
  return `${toPersianDigits(hours)} ساعت و ${toPersianDigits(mins)} دقیقه`;
}

/**
 * Compact duration format for tight timeline bars & English ghost preview (e.g., "1h 15m", "45m", "2h")
 */
export function formatDurationCompact(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export function toPersianDigits(input: number | string): string {
  const map = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return String(input).replace(/\d/g, (d) => map[Number(d)]);
}

/**
 * Convert Date to local YYYY-MM-DD key.
 */
export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Parse YYYY-MM-DD into a local Date at noon (avoiding DST midnight edge cases).
 */
export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

/**
 * Add deltaDays to a YYYY-MM-DD dateKey and return new YYYY-MM-DD.
 */
export function addDays(dateKey: string, deltaDays: number): string {
  const dt = parseDateKey(dateKey);
  dt.setDate(dt.getDate() + deltaDays);
  return toDateKey(dt);
}

/**
 * Return the 7 date keys of the week containing `dateKey` (Saturday to Friday in Iranian calendar).
 */
export function getWeekDateKeys(dateKey: string): string[] {
  const dt = parseDateKey(dateKey);
  // JS getDay(): 0=Sun, 1=Mon, ..., 6=Sat. We want Saturday (6) -> offset 0.
  const jsDay = dt.getDay();
  const offsetFromSaturday = (jsDay + 1) % 7;
  const startOfWeek = addDays(dateKey, -offsetFromSaturday);
  return Array.from({length: 7}, (_, idx) => addDays(startOfWeek, idx));
}

/**
 * Get Persian Jalali parts (year, month, day, weekday, formatted string) via Intl.
 */
export function formatPersianDate(dateKey: string): {
  full: string;
  short: string;
  weekday: string;
  dayNumber: string;
  monthYear: string;
} {
  const dt = parseDateKey(dateKey);
  try {
    const weekday = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {weekday: 'long'}).format(dt);
    const dayNumber = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {day: 'numeric'}).format(dt);
    const monthName = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {month: 'long'}).format(dt);
    const year = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {year: 'numeric'}).format(dt);
    return {
      full: `${weekday}، ${dayNumber} ${monthName} ${year}`,
      short: `${dayNumber} ${monthName}`,
      weekday,
      dayNumber,
      monthYear: `${monthName} ${year}`,
    };
  } catch {
    return {
      full: dateKey,
      short: dateKey,
      weekday: '',
      dayNumber: dateKey.slice(-2),
      monthYear: dateKey.slice(0, 7),
    };
  }
}

/**
 * Get Jalali year and month index (1..12) for grouping/filtering by Persian month,
 * or fallback to Gregorian YYYY-MM if Intl calendar isn't supported.
 */
export function getPersianMonthKey(dateKey: string): string {
  const dt = parseDateKey(dateKey);
  try {
    const parts = new Intl.DateTimeFormat('en-u-ca-persian', {
      year: 'numeric',
      month: '2-digit',
    }).formatToParts(dt);
    const y = parts.find((p) => p.type === 'year')?.value ?? String(dt.getFullYear());
    const m = parts.find((p) => p.type === 'month')?.value ?? String(dt.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  } catch {
    return dateKey.slice(0, 7);
  }
}

/**
 * Build a 42-cell (6-week) calendar grid for the Persian month containing `anchorDateKey`
 * (or Gregorian fallback if needed), aligned Saturday -> Friday.
 */
export function getMonthGridDates(anchorDateKey: string): {
  monthKey: string;
  monthLabel: string;
  cells: Array<{dateKey: string; inCurrentMonth: boolean}>;
} {
  const targetMonthKey = getPersianMonthKey(anchorDateKey);
  const dt = parseDateKey(anchorDateKey);
  const {monthYear} = formatPersianDate(anchorDateKey);

  // Walk backward up to 35 days to find the 1st day of this Persian month
  let firstDayKey = anchorDateKey;
  for (let i = 0; i < 35; i++) {
    const prev = addDays(firstDayKey, -1);
    if (getPersianMonthKey(prev) !== targetMonthKey) {
      break;
    }
    firstDayKey = prev;
  }

  const firstDt = parseDateKey(firstDayKey);
  const offsetFromSat = (firstDt.getDay() + 1) % 7;
  const gridStartKey = addDays(firstDayKey, -offsetFromSat);

  const cells = Array.from({length: 42}, (_, i) => {
    const k = addDays(gridStartKey, i);
    return {
      dateKey: k,
      inCurrentMonth: getPersianMonthKey(k) === targetMonthKey,
    };
  });

  // Also ensure dt isn't unused
  void dt;

  return {
    monthKey: targetMonthKey,
    monthLabel: monthYear,
    cells,
  };
}
