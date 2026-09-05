export function fmtN(n: number | string | null | undefined): string {
  return Number(n || 0).toLocaleString();
}

export function fmtE(n: number | string | null | undefined): string {
  return 'ETB ' + Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

const ONES = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen',
];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

function numberToWordsUnderThousand(value: number): string {
  const num = Math.floor(Number(value) || 0);
  if (num < 20) return ONES[num];
  if (num < 100) {
    const tenWord = TENS[Math.floor(num / 10)];
    const remainder = num % 10;
    return remainder ? `${tenWord}-${ONES[remainder]}` : tenWord;
  }
  const hundredWord = `${ONES[Math.floor(num / 100)]} hundred`;
  const remainder = num % 100;
  return remainder ? `${hundredWord} ${numberToWordsUnderThousand(remainder)}` : hundredWord;
}

// ETB amount spelled out for printed documents (delivery orders, receipts).
export function amountToWords(amount: number): string {
  const total = Math.max(0, Number(amount) || 0);
  const birr = Math.floor(total);
  const cents = Math.round((total - birr) * 100);
  if (birr === 0 && cents === 0) return 'Zero birr only';

  const scales = ['', 'thousand', 'million', 'billion'];
  let remaining = birr;
  const parts: string[] = [];
  let scaleIndex = 0;
  while (remaining > 0) {
    const chunk = remaining % 1000;
    if (chunk) {
      const chunkWords = numberToWordsUnderThousand(chunk);
      parts.unshift(scales[scaleIndex] ? `${chunkWords} ${scales[scaleIndex]}` : chunkWords);
    }
    remaining = Math.floor(remaining / 1000);
    scaleIndex += 1;
  }

  const birrWords = parts.length ? `${parts.join(' ')} birr` : 'zero birr';
  const capitalize = (s: string) => s.replace(/^./, (c) => c.toUpperCase());
  if (!cents) return capitalize(`${birrWords} only`);
  return capitalize(`${birrWords} and ${numberToWordsUnderThousand(cents)} cents`);
}
