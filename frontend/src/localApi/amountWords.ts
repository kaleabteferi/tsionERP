// Spells a Birr amount in English for printed documents, as banks and the
// tax authority expect on invoices and receipts ("... Birr and 50/100").
// Port of backend/lib/amountWords.js.

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const SCALES = ['', 'thousand', 'million', 'billion'];

function underThousand(n: number): string {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '');
  return ONES[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' ' + underThousand(n % 100) : '');
}

export function amountToWords(amount: number): string {
  const cents = Math.round(Math.max(0, Number(amount) || 0) * 100);
  let birr = Math.floor(cents / 100);
  const rem = cents % 100;
  const parts: string[] = [];
  let i = 0;
  if (birr === 0) parts.push('zero');
  while (birr > 0) {
    const chunk = birr % 1000;
    if (chunk) parts.unshift(underThousand(chunk) + (SCALES[i] ? ' ' + SCALES[i] : ''));
    birr = Math.floor(birr / 1000);
    i += 1;
  }
  const words = parts.join(' ') + ' Birr';
  const out = words + (rem ? ` and ${String(rem).padStart(2, '0')}/100` : ' only');
  return out.charAt(0).toUpperCase() + out.slice(1);
}
