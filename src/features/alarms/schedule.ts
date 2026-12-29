/** Day bits: bit 0 = Sunday … bit 6 = Saturday (same as the native side). 0 = one time. */
export const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const EVERY_DAY = 0b1111111;
export const WEEKDAYS = 0b0111110;
export const WEEKENDS = 0b1000001;

export const hasDay = (days: number, day: number) => (days & (1 << day)) !== 0;
export const toggleDay = (days: number, day: number) => days ^ (1 << day);

/** Next time an alarm at hour:minute on these days rings, strictly after `now`. */
export function nextOccurrence(hour: number, minute: number, days: number, now: Date = new Date()): Date {
  const d = new Date(now);
  d.setHours(hour, minute, 0, 0);
  for (let i = 0; i < 8; i++) {
    if (d.getTime() > now.getTime() && (days === 0 || hasDay(days, d.getDay()))) return d;
    d.setDate(d.getDate() + 1);
    d.setHours(hour, minute, 0, 0);
  }
  return d;
}

export function formatTime(hour: number, minute: number): { time: string; ampm: string } {
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return { time: `${h12}:${String(minute).padStart(2, '0')}`, ampm: hour < 12 ? 'AM' : 'PM' };
}

export function daysLabel(days: number): string {
  if (days === 0) return 'Once';
  if (days === EVERY_DAY) return 'Every day';
  if (days === WEEKDAYS) return 'Weekdays';
  if (days === WEEKENDS) return 'Weekends';
  // Monday-first reads more naturally in a list.
  return [1, 2, 3, 4, 5, 6, 0]
    .filter((d) => hasDay(days, d))
    .map((d) => DAY_NAMES[d].slice(0, 3))
    .join(', ');
}

/** "Rings in 7 h 12 min" */
export function timeUntil(target: Date, now: Date = new Date()): string {
  const mins = Math.max(1, Math.ceil((target.getTime() - now.getTime()) / 60_000));
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  const parts: string[] = [];
  if (d) parts.push(`${d} d`);
  if (h) parts.push(`${h} h`);
  if (m && !d) parts.push(`${m} min`);
  return `Rings in ${parts.join(' ')}`;
}
