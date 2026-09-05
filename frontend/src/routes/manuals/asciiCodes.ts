// Key-entry table for the register's text/name entry mode, transcribed from
// the printed ASCII CODE table in the machine's manual. Most letters are a
// direct 2-digit code; six letters (J,K,L,M,N,O) and Z share the "4"/"5"
// prefix key with a second key to pick the letter within that group —
// exactly like old phone-keypad text entry. Digits are a clean 30+n pattern
// confirmed by the worked examples (e.g. "5" = 35 in "2.5 METER").
export interface KeyCode {
  // Either a single physical key press ("41") or a two-key combo
  // (prefix + selector, e.g. "4" then "PAY" to type N).
  prefix: string;
  selector?: string;
}

const DIRECT_LETTERS: Record<string, string> = {
  A: '41', B: '42', C: '43', D: '44', E: '45', F: '46', G: '47', H: '48',
  I: '49', P: '50', Q: '51', R: '52', S: '53', T: '54', U: '55', V: '56',
  W: '57', X: '58', Y: '59',
};

// Letters reached via a prefix key + selector (phone-keypad style).
const COMBO_LETTERS: Record<string, KeyCode> = {
  J: { prefix: '4', selector: '01' },
  K: { prefix: '4', selector: '02' },
  L: { prefix: '4', selector: '03' },
  M: { prefix: '4', selector: '04' },
  N: { prefix: '4', selector: 'PAY' },
  O: { prefix: '4', selector: 'PLU' },
  Z: { prefix: '5', selector: '01' },
};

const SYMBOLS: Record<string, KeyCode> = {
  ' ': { prefix: '20' },
  '(': { prefix: '28' },
  ')': { prefix: '29' },
  '.': { prefix: '2', selector: 'PAY' },
  '-': { prefix: '2', selector: '04' },
  '\\': { prefix: '5', selector: '03' },
  '/': { prefix: '2', selector: 'PLU' },
  '*': { prefix: '2', selector: '03' },
  '"': { prefix: '2', selector: '01' },
  '?': { prefix: '22' },
  $: { prefix: '24' },
  '%': { prefix: '25' },
  '!': { prefix: '21' },
  '+': { prefix: '2', selector: '02' },
  '@': { prefix: '40' },
  '=': { prefix: '3', selector: '04' },
  '&': { prefix: '26' },
};

export function codeForChar(char: string): KeyCode | null {
  const upper = char.toUpperCase();
  if (DIRECT_LETTERS[upper]) return { prefix: DIRECT_LETTERS[upper] };
  if (COMBO_LETTERS[upper]) return COMBO_LETTERS[upper];
  if (/[0-9]/.test(upper)) return { prefix: String(30 + Number(upper)) };
  if (SYMBOLS[char]) return SYMBOLS[char];
  return null;
}

export interface EncodedChar {
  char: string;
  code: KeyCode | null;
}

export function encodeWord(word: string): EncodedChar[] {
  return Array.from(word).map((char) => ({ char, code: codeForChar(char) }));
}
