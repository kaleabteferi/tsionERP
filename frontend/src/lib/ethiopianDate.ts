// Gregorian → Ethiopian calendar (Amete Mihret). Mirrors
// backend/lib/ethiopianDate.js so screen and paper always agree.

export const ET_MONTHS_EN = ['Meskerem', 'Tikimt', 'Hidar', 'Tahsas', 'Tir', 'Yekatit', 'Megabit', 'Miyazya', 'Ginbot', 'Sene', 'Hamle', 'Nehase', 'Pagume'];

const EPOCH = 1723856;

function jdn(y: number, m: number, d: number): number {
  const a = Math.floor((14 - m) / 12);
  const yy = y + 4800 - a;
  const mm = m + 12 * a - 3;
  return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
}

export function toEthiopian(date: Date, useLocalDay = true): { year: number; month: number; day: number } {
  const y = useLocalDay ? date.getFullYear() : date.getUTCFullYear();
  const m = (useLocalDay ? date.getMonth() : date.getUTCMonth()) + 1;
  const d = useLocalDay ? date.getDate() : date.getUTCDate();
  const j = jdn(y, m, d);
  const r = (j - EPOCH) % 1461;
  const n = (r % 365) + 365 * Math.floor(r / 1460);
  return {
    year: 4 * Math.floor((j - EPOCH) / 1461) + Math.floor(r / 365) - Math.floor(r / 1460),
    month: Math.floor(n / 30) + 1,
    day: (n % 30) + 1,
  };
}

/** Formats an Ethiopian calendar date in English. */
export function fmtEthiopian(input: Date | string | null | undefined): string {
  if (!input) return '—';
  // Date-only strings from the API are calendar days, read them as UTC.
  const isDateOnly = typeof input === 'string' && /^\d{4}-\d{2}-\d{2}(T00:00:00(\.000)?Z)?$/.test(input);
  const date = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) return '—';
  const e = toEthiopian(date, !isDateOnly);
  return `${ET_MONTHS_EN[e.month - 1]} ${e.day}, ${e.year} E.C.`;
}
