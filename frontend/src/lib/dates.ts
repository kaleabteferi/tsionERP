const EAT_OFFSET_MS = 3 * 60 * 60 * 1000; // Ethiopia is UTC+3, no DST

// "Today" in Ethiopia local time as YYYY-MM-DD, for date-input defaults.
// Mirrors backend/lib/date.js — avoids the UTC-based off-by-one-day bug the
// old frontend had for early-morning EAT times.
export function todayEAT(): string {
  return new Date(Date.now() + EAT_OFFSET_MS).toISOString().slice(0, 10);
}

export function fmtDate(d: string | Date | null | undefined): string {
  if (!d) return '—';
  try {
    return new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch {
    return String(d);
  }
}

export function fmtDateLong(d: string | Date | null | undefined): string {
  if (!d) return '—';
  try {
    return new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });
  } catch {
    return String(d);
  }
}
