// Excel and CSV exports, built in the browser. Port of backend/routes/export.js.

import { readDb } from './store';
import { round2, type Db } from './db';
import { HttpError } from './store';

const BRAND = 'FF8B1A1A';
const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export interface FileResult { blob: Blob; filename: string }

/* eslint-disable @typescript-eslint/no-explicit-any */
async function excel() {
  // Loaded only when someone exports: it's a large library.
  const mod: any = await import('exceljs');
  return mod.default ?? mod;
}

function applyHeaderStyle(cell: any) {
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BRAND } };
  cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
  cell.border = { bottom: { style: 'thin', color: { argb: 'FFCCCCCC' } } };
  cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: false };
}

function autoWidth(sheet: any) {
  sheet.columns.forEach((col: any) => {
    let max = col.header ? String(col.header).length : 10;
    col.eachCell({ includeEmpty: false }, (cell: any) => {
      const val = cell.value !== null && cell.value !== undefined ? String(cell.value) : '';
      if (val.length > max) max = val.length;
    });
    col.width = Math.min(max + 4, 45);
  });
}

async function workbookFile(wb: any, prefix: string): Promise<FileResult> {
  const buffer = await wb.xlsx.writeBuffer();
  return { blob: new Blob([buffer], { type: XLSX_TYPE }), filename: `${prefix}-${Date.now()}.xlsx` };
}

const balance = (d: Db['deliveries'][number]) => round2(d.qty_delivered - d.qty_sold - d.qty_returned);
const maxOf = (xs: string[]) => (xs.length ? xs.reduce((m, x) => (x > m ? x : m)) : null);
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);

async function supermarketsXlsx(): Promise<FileResult> {
  const db = await readDb();
  const rows = [...db.supermarkets].sort(byName).map((s) => ({
    ...s,
    consignment_stock: round2(db.deliveries.filter((d) => d.supermarket_id === s.id).reduce((a, d) => a + balance(d), 0)),
  }));

  const ExcelJS = await excel();
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Tsion ERP';
  const ws = wb.addWorksheet('Supermarkets');
  ws.columns = [
    { header: 'Code', key: 'code' },
    { header: 'Name', key: 'name' },
    { header: 'Branch', key: 'branch' },
    { header: 'TIN', key: 'tin' },
    { header: 'Contact', key: 'contact_name' },
    { header: 'Phone', key: 'phone' },
    { header: 'Email', key: 'email' },
    { header: 'Address', key: 'address' },
    { header: 'Credit Limit', key: 'credit_limit', style: { numFmt: '#,##0.00' } },
    { header: 'Outstanding (ETB)', key: 'outstanding', style: { numFmt: '#,##0.00' } },
    { header: 'Consignment Stock (KG)', key: 'consignment_stock', style: { numFmt: '#,##0' } },
    { header: 'Status', key: 'status' },
    { header: 'Payment Terms', key: 'payment_terms' },
    { header: 'Created At', key: 'created_at' },
  ];
  ws.getRow(1).eachCell(applyHeaderStyle);
  rows.forEach((r, i) => {
    const row = ws.addRow(r);
    row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: i % 2 === 0 ? 'FFFFFFFF' : 'FFFFF8F8' } };
    row.getCell('status').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: r.status === 'Active' ? 'FFE8F5E9' : 'FFFFF3E0' } };
  });
  autoWidth(ws);
  ws.getRow(1).height = 22;
  return workbookFile(wb, 'tsion-supermarkets');
}

async function deliveriesXlsx(): Promise<FileResult> {
  const db = await readDb();
  // Revenue comes from the sales reports (priced when each sale was
  // reported), not today's price — see backend/routes/export.js.
  const rows = [...db.deliveries]
    .sort((a, b) => (a.delivery_date < b.delivery_date ? 1 : -1))
    .map((d) => {
      const s = db.supermarkets.find((x) => x.id === d.supermarket_id);
      const revenue = round2(db.sales_reports.filter((r) => r.delivery_id === d.id).reduce((a, r) => a + r.qty_sold * r.price_per_kg, 0));
      return {
        fs_number: d.fs_number, supermarket: s?.name ?? '', branch: s?.branch ?? '',
        qty_delivered: d.qty_delivered, qty_sold: d.qty_sold, qty_returned: d.qty_returned, qty_balance: balance(d),
        delivery_date: d.delivery_date, status: d.status, driver: d.driver,
        price_per_kg: d.qty_sold > 0 ? round2(revenue / d.qty_sold) : null, revenue,
      };
    });

  const ExcelJS = await excel();
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Tsion ERP';
  const ws = wb.addWorksheet('Deliveries');
  ws.columns = [
    { header: 'FS Number', key: 'fs_number' },
    { header: 'Supermarket', key: 'supermarket' },
    { header: 'Branch', key: 'branch' },
    { header: 'Qty Delivered', key: 'qty_delivered', style: { numFmt: '#,##0' } },
    { header: 'Qty Sold', key: 'qty_sold', style: { numFmt: '#,##0' } },
    { header: 'Qty Returned', key: 'qty_returned', style: { numFmt: '#,##0' } },
    { header: 'Balance (KG)', key: 'qty_balance', style: { numFmt: '#,##0' } },
    { header: 'Revenue (ETB)', key: 'revenue', style: { numFmt: '#,##0.00' } },
    { header: 'Price/KG', key: 'price_per_kg', style: { numFmt: '#,##0.00' } },
    { header: 'Delivery Date', key: 'delivery_date' },
    { header: 'Status', key: 'status' },
    { header: 'Driver', key: 'driver' },
  ];
  ws.getRow(1).eachCell(applyHeaderStyle);
  ws.getRow(1).height = 22;
  rows.forEach((r, i) => {
    const row = ws.addRow(r);
    row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: i % 2 === 0 ? 'FFFFFFFF' : 'FFFFF8F8' } };
  });
  ws.addRow({});
  const last = rows.length + 1;
  const totals = ws.addRow({
    fs_number: 'TOTALS',
    qty_delivered: { formula: `SUM(D2:D${last})` },
    qty_sold: { formula: `SUM(E2:E${last})` },
    qty_returned: { formula: `SUM(F2:F${last})` },
    qty_balance: { formula: `SUM(G2:G${last})` },
    revenue: { formula: `SUM(H2:H${last})` },
  });
  totals.font = { bold: true };
  totals.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF8F8' } };
  autoWidth(ws);
  return workbookFile(wb, 'tsion-deliveries');
}

async function receivablesXlsx(): Promise<FileResult> {
  const db = await readDb();
  const rows = db.supermarkets
    .filter((s) => s.status === 'Active')
    .sort((a, b) => b.outstanding - a.outstanding)
    .map((s) => ({
      code: s.code, name: s.name, branch: s.branch, credit_limit: s.credit_limit, outstanding: s.outstanding,
      credit_pct: s.credit_limit ? Math.round((s.outstanding / s.credit_limit) * 1000) / 10 : null,
      credit_status: s.outstanding > s.credit_limit ? 'Over Limit' : s.outstanding > s.credit_limit * 0.8 ? 'Near Limit' : 'Good',
      last_payment: maxOf(db.payments.filter((p) => p.supermarket_id === s.id).map((p) => p.payment_date)),
      last_delivery: maxOf(db.deliveries.filter((d) => d.supermarket_id === s.id).map((d) => d.delivery_date)),
    }));

  const ExcelJS = await excel();
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Tsion ERP';
  const ws = wb.addWorksheet('Receivables');
  ws.columns = [
    { header: 'Code', key: 'code' },
    { header: 'Supermarket', key: 'name' },
    { header: 'Branch', key: 'branch' },
    { header: 'Credit Limit', key: 'credit_limit', style: { numFmt: '#,##0.00' } },
    { header: 'Outstanding', key: 'outstanding', style: { numFmt: '#,##0.00' } },
    { header: 'Credit Used (%)', key: 'credit_pct', style: { numFmt: '0.0"%"' } },
    { header: 'Credit Status', key: 'credit_status' },
    { header: 'Last Payment', key: 'last_payment' },
    { header: 'Last Delivery', key: 'last_delivery' },
  ];
  ws.getRow(1).eachCell(applyHeaderStyle);
  ws.getRow(1).height = 22;
  const statusColors: Record<string, string> = { 'Over Limit': 'FFFFCDD2', 'Near Limit': 'FFFFF9C4', Good: 'FFE8F5E9' };
  rows.forEach((r, i) => {
    const row = ws.addRow(r);
    row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: i % 2 === 0 ? 'FFFFFFFF' : 'FFFFF8F8' } };
    row.getCell('credit_status').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: statusColors[r.credit_status] } };
  });
  autoWidth(ws);
  return workbookFile(wb, 'tsion-receivables');
}

async function csv(table: string): Promise<FileResult> {
  const allowed = ['supermarkets', 'deliveries', 'payments', 'inventory_transactions'] as const;
  if (!(allowed as readonly string[]).includes(table)) throw new HttpError(400, 'Invalid table');
  const db = await readDb();
  const source = db[table as (typeof allowed)[number]] as unknown as Array<Record<string, unknown>>;
  const rows = [...source]
    .map((r) => (table === 'deliveries' ? { ...r, qty_balance: balance(r as unknown as Db['deliveries'][number]) } : r))
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    .slice(0, 5000);
  if (!rows.length) throw new HttpError(404, 'No data to export yet');
  const headers = Object.keys(rows[0]);
  const text = [
    headers.join(','),
    ...rows.map((r) => headers.map((h) => {
      const v = r[h] == null ? '' : String(r[h]);
      return v.includes(',') || v.includes('"') || v.includes('\n') ? `"${v.replace(/"/g, '""')}"` : v;
    }).join(',')),
  ].join('\n');
  return { blob: new Blob([text], { type: 'text/csv' }), filename: `tsion-${table}-${Date.now()}.csv` };
}

// Same paths the old server served, e.g. "/export/csv/payments".
export function exportFile(path: string): Promise<FileResult> {
  const p = path.replace(/^\/export\//, '');
  if (p === 'supermarkets') return supermarketsXlsx();
  if (p === 'deliveries') return deliveriesXlsx();
  if (p === 'receivables') return receivablesXlsx();
  if (p.startsWith('csv/')) return csv(p.slice(4));
  return Promise.reject(new HttpError(404, 'Unknown export'));
}

export function downloadFile({ blob, filename }: FileResult) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
