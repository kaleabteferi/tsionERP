import { asApiCall } from './client';
// The PDF library is large, so it's only downloaded the first time a document is made.
const docs = () => import('../localApi/pdf');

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

// Every document is generated in the browser and returned as a PDF Blob.
// Open a blank tab before awaiting (openBlobWindow) so it isn't blocked as
// a popup, then fill it with the blob (fillBlobWindow).
export const pdfApi = {
  deliveryNote: (deliveryId: string, opts?: { copy?: 'original' | 'copy'; bw?: boolean }) =>
    asApiCall(async () => (await docs()).deliveryNote(deliveryId, opts) as Promise<Blob>),
  salesReceipt: (deliveryId: string, opts?: SalesReceiptOptions) =>
    asApiCall(async () => (await docs()).salesReceipt(deliveryId, opts, false) as Promise<Blob>),
  salesReceiptAttachment: (deliveryId: string, opts?: SalesReceiptOptions) =>
    asApiCall(async () => (await docs()).salesReceipt(deliveryId, opts, true) as Promise<Blob>),
  priceChangeLetter: (input: PriceChangeLetterInput) => asApiCall(async () => (await docs()).priceChangeLetter(input) as Promise<Blob>),
  deliveryOrder: (input: DeliveryOrderInput) => asApiCall(async () => (await docs()).deliveryOrder(input) as Promise<Blob>),
};
