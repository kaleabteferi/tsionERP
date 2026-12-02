// Gregorian → Ethiopian calendar (Amete Mihret) via Julian Day Number.
// Ethiopian documents customarily carry both dates; the tax authority's
// accounting periods also follow Ethiopian months.

const MONTHS_EN = ['Meskerem', 'Tikimt', 'Hidar', 'Tahsas', 'Tir', 'Yekatit', 'Megabit', 'Miyazya', 'Ginbot', 'Sene', 'Hamle', 'Nehase', 'Pagume'];

const ETHIOPIC_EPOCH = 1723856; // JDN offset used by the standard conversion

function gregorianToJdn(y, m, d) {
  const a = Math.floor((14 - m) / 12);
  const yy = y + 4800 - a;
  const mm = m + 12 * a - 3;
  return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
}

function toEthiopian(input) {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return null;
  // Use the calendar day as stored (dates from Postgres arrive as UTC midnight).
  const jdn = gregorianToJdn(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
  const r = (jdn - ETHIOPIC_EPOCH) % 1461;
  const n = (r % 365) + 365 * Math.floor(r / 1460);
  const year = 4 * Math.floor((jdn - ETHIOPIC_EPOCH) / 1461) + Math.floor(r / 365) - Math.floor(r / 1460);
  const month = Math.floor(n / 30) + 1;
  const day = (n % 30) + 1;
  return { year, month, day };
}

// "Hidar 23, 2019 E.C."
function formatEthiopian(input) {
  const e = toEthiopian(input);
  if (!e) return '';
  return `${MONTHS_EN[e.month - 1]} ${e.day}, ${e.year} E.C.`;
}

module.exports = { toEthiopian, formatEthiopian, MONTHS_EN };
