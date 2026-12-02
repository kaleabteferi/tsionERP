// Ethiopian-calendar date for printed documents, read as a calendar day
// (UTC), matching backend/lib/ethiopianDate.js.
import { ET_MONTHS_EN, toEthiopian } from '../lib/ethiopianDate';

export function formatEthiopian(input: Date | string): string {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return '';
  const e = toEthiopian(date, false);
  return `${ET_MONTHS_EN[e.month - 1]} ${e.day}, ${e.year} E.C.`;
}
