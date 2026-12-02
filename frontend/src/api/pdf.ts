import { BASE_URL, postForBlob } from './client';

export interface SalesReceiptOptions {
  adjust_kg?: number;
  adjust_note?: string;
  product_lines?: Array<{ name: string; qty: number }>;
  fs_no?: string;
  doc_date?: string;
  bw?: boolean;
  copy?: 'original' | 'copy';
  mrc?: string;
}

function salesReceiptQuery(opts: SalesReceiptOptions = {}): string {
  const q = new URLSearchParams();
  if (opts.adjust_kg !== undefined) q.set('adjust_kg', String(opts.adjust_kg));
  if (opts.adjust_note) q.set('adjust_note', opts.adjust_note);
  if (opts.product_lines?.length) q.set('product_lines', JSON.stringify(opts.product_lines));
  if (opts.fs_no) q.set('fs_no', opts.fs_no);
  if (opts.doc_date) q.set('doc_date', opts.doc_date);
  if (opts.bw) q.set('bw', '1');
  if (opts.copy) q.set('copy', opts.copy);
  if (opts.mrc) q.set('mrc', opts.mrc);
  const qs = q.toString();
  return qs ? `?${qs}` : '';
}

export interface PriceChangeLetterInput {
  new_price: number;
  old_price?: number;
  effective_date: string;
  message_body?: string;
  supermarket_ids?: string[];
  include_stamp?: boolean;
}

export interface DeliveryOrderInput {
  supermarket_id: string;
  qty: number;
  delivery_date?: string;
  driver?: string;
  notes?: string;
}

// GET-based document routes open directly in a new tab — cookies travel
// with a top-level navigation even cross-origin (SameSite=Lax), so no fetch
// dance is needed for these.
export const pdfApi = {
  deliveryNoteUrl: (deliveryId: string, opts?: { copy?: 'original' | 'copy'; bw?: boolean }) =>
    `${BASE_URL}/pdf/delivery-note/${deliveryId}${salesReceiptQuery(opts)}`,
  salesReceiptUrl: (deliveryId: string, opts?: SalesReceiptOptions) =>
    `${BASE_URL}/pdf/sales-receipt/${deliveryId}${salesReceiptQuery(opts)}`,
  salesReceiptAttachmentUrl: (deliveryId: string, opts?: SalesReceiptOptions) =>
    `${BASE_URL}/pdf/sales-receipt-attachment/${deliveryId}${salesReceiptQuery(opts)}`,

  // POST-based routes need a real request — return a Blob for the caller to
  // open via a blob: URL (open a blank popup before awaiting to dodge
  // popup blockers, then set its location once the blob is ready).
  priceChangeLetter: (input: PriceChangeLetterInput) => postForBlob('/pdf/price-change-letter', input),
  deliveryOrder: (input: DeliveryOrderInput) => postForBlob('/pdf/delivery-order', input),
};
