// Seller details printed on every document. Mirrors backend/config/company.js,
// read from build-time env vars (set them as GitHub Actions variables) so the
// real registration numbers don't live in source control.

const env = import.meta.env;

function vatMode(): 'inclusive' | 'exclusive' | 'exempt' | 'none' {
  const raw = String(env.VITE_VAT_MODE || '').trim().toLowerCase();
  if (raw === 'inclusive' || raw === 'exclusive' || raw === 'exempt' || raw === 'none') return raw;
  return env.VITE_COMPANY_VAT_NO ? 'inclusive' : 'none';
}

const rate = parseFloat(env.VITE_VAT_RATE);

export const COMPANY = {
  name: (env.VITE_COMPANY_NAME as string) || 'Tsion Parboiled Brown Rice',
  phone: (env.VITE_COMPANY_PHONE as string) || '+251 94 413 5444',
  email: (env.VITE_COMPANY_EMAIL as string) || '',
  address: (env.VITE_COMPANY_ADDRESS as string) || 'Addis Ababa, Ethiopia',
  tin: (env.VITE_COMPANY_TIN as string) || '',
  vatNo: (env.VITE_COMPANY_VAT_NO as string) || '',
  mrc: (env.VITE_COMPANY_MRC as string) || '',
  tagline: (env.VITE_COMPANY_TAGLINE as string) || '100% Natural · Healthy · Gluten Free · Made in Ethiopia',
  vatMode: vatMode(),
  vatRate: Number.isFinite(rate) ? rate : 15,
};
