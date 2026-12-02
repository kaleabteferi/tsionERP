require('dotenv').config();

// Seller details printed on every document. Ethiopian tax documents must
// carry the supplier's TIN (Tax Administration Proclamation 983/2016,
// Art. 103) and, when VAT-registered, the VAT registration number.
// Everything is read from environment variables so the real numbers never
// live in source control.

function vatMode() {
  const raw = String(process.env.VAT_MODE || '').trim().toLowerCase();
  if (['inclusive', 'exclusive', 'exempt', 'none'].includes(raw)) return raw;
  // Without a VAT registration number the business must not show VAT, so
  // default to "none"; with one, assume existing prices already include it
  // (keeps every total identical to what was invoiced before).
  return process.env.COMPANY_VAT_NO ? 'inclusive' : 'none';
}

const rate = parseFloat(process.env.VAT_RATE);

module.exports = {
  name: process.env.COMPANY_NAME || 'ETETU LEGESSE DEGEBASSA',
  phone: process.env.COMPANY_PHONE || '+251 94 413 5444',
  email: process.env.COMPANY_EMAIL || '',
  address: process.env.COMPANY_ADDRESS || 'Addis Ababa, Ethiopia',
  tin: process.env.COMPANY_TIN || '',
  vatNo: process.env.COMPANY_VAT_NO || '',
  // Sales register (cash register) machine registration code — printed on
  // receipt attachments so they can be matched to the fiscal receipt.
  mrc: process.env.COMPANY_MRC || '',
  bank: process.env.COMPANY_BANK || '',
  tagline: process.env.COMPANY_TAGLINE || '100% Natural · Healthy · Gluten Free · Made in Ethiopia',
  vatMode: vatMode(),
  vatRate: Number.isFinite(rate) ? rate : 15,
};
