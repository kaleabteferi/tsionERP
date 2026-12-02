// The former Express API (backend/routes/*.js), running in the browser
// against the JSON database. Paths, request bodies, responses and error
// messages match the old server so the pages didn't have to change.

import {
  nextSequence, num, round2, uuid,
  type Db, type DeliveryRow, type FollowupRow, type GroupRow, type SupermarketRow,
} from './db';
import { HttpError, mutate, readDb } from './store';
import { COMPANY } from './company';

type Query = URLSearchParams;
type Body = Record<string, unknown>;
interface Ctx { params: Record<string, string>; query: Query; body: Body }
export interface Result { status: number; body: unknown }
type Handler = (ctx: Ctx) => Promise<Result | unknown>;

const ok = (body: unknown, status = 200): Result => ({ status, body });
const created = (body: unknown): Result => ({ status: 201, body });
const bad = (msg: string) => new HttpError(400, msg);
const notFound = (msg = 'Not found') => new HttpError(404, msg);

// ── Helpers ─────────────────────────────────────────────────────────────
const EAT_OFFSET_MS = 3 * 60 * 60 * 1000;
const todayEAT = () => new Date(Date.now() + EAT_OFFSET_MS).toISOString().slice(0, 10);
const nowIso = () => new Date().toISOString();
const str = (v: unknown) => (v == null ? '' : String(v));
const strOrNull = (v: unknown) => (v == null || v === '' ? null : String(v));
const blank = (v: unknown) => v == null || v === '' || v === false || v === 0;
const isFloat = (v: unknown) => v !== '' && v != null && Number.isFinite(Number(v));
const isUuid = (v: unknown) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str(v));
const dateOnly = (v: unknown) => str(v).slice(0, 10);
const desc = (a: string, b: string) => (a < b ? 1 : a > b ? -1 : 0);
const asc = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

function latestPriceRow(db: Db, onOrBefore?: string) {
  return db.pricing
    .filter((p) => !onOrBefore || p.effective_date <= onOrBefore)
    .sort((a, b) => desc(a.effective_date, b.effective_date) || desc(a.created_at, b.created_at))[0];
}
export function latestPrice(db: Db, onOrBefore?: string): number {
  return num(latestPriceRow(db, onOrBefore)?.price_per_kg ?? 85);
}

const balance = (d: DeliveryRow) => round2(d.qty_delivered - d.qty_sold - d.qty_returned);
const consignmentStock = (db: Db, smId: string) =>
  round2(db.deliveries.filter((d) => d.supermarket_id === smId).reduce((s, d) => s + balance(d), 0));
const groupOf = (db: Db, sm: SupermarketRow) => db.supermarket_groups.find((g) => g.id === sm.group_id);
const smById = (db: Db, id: string) => db.supermarkets.find((s) => s.id === id);

function deliveryOut(db: Db, d: DeliveryRow, extra: 'list' | 'detail' | 'basic' = 'basic') {
  const s = smById(db, d.supermarket_id);
  const out: Record<string, unknown> = {
    ...d, qty_balance: balance(d), supermarket_name: s?.name ?? '', supermarket_branch: s?.branch ?? null,
  };
  if (extra === 'list') out.supermarket_code = s?.code ?? '';
  if (extra === 'detail') Object.assign(out, {
    supermarket_address: s?.address ?? null, contact_name: s?.contact_name ?? null,
    supermarket_phone: s?.phone ?? null, supermarket_tin: s?.tin ?? null,
  });
  return out;
}

// ── Supermarkets ───────────────────────────────────────────────────────
function validateSupermarket(b: Body) {
  const name = str(b.name).trim();
  if (!name) throw bad('Name is required');
  if (name.length > 150) throw bad('Name must be at most 150 characters');
  const maxLen: Array<[string, number, string]> = [
    ['branch', 150, 'Branch must be at most 150 characters'],
    ['tin', 30, 'TIN must be at most 30 characters'],
    ['contact_name', 100, 'Contact name must be at most 100 characters'],
    ['phone', 30, 'Phone must be at most 30 characters'],
    ['payment_terms', 50, 'Payment terms must be at most 50 characters'],
  ];
  for (const [k, max, msg] of maxLen) if (!blank(b[k]) && str(b[k]).length > max) throw bad(msg);
  if (!blank(b.email) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str(b.email))) throw bad('Invalid email address');
  if (!blank(b.lat) && !(isFloat(b.lat) && Math.abs(Number(b.lat)) <= 90)) throw bad('Invalid latitude');
  if (!blank(b.lng) && !(isFloat(b.lng) && Math.abs(Number(b.lng)) <= 180)) throw bad('Invalid longitude');
  if (!blank(b.credit_limit) && !(isFloat(b.credit_limit) && Number(b.credit_limit) >= 0)) throw bad('Credit limit must be zero or more');
  if (!blank(b.status) && !['Active', 'Inactive'].includes(str(b.status))) throw bad('Invalid status');
  if (!blank(b.group_id) && !isUuid(b.group_id)) throw bad('Choose a valid supermarket');
  return name;
}

// The parent supermarket (group) a branch belongs to: the chosen one, or
// one matched/created by name.
function chooseGroup(db: Db, name: string, groupId: unknown): GroupRow | undefined {
  if (!blank(groupId)) return db.supermarket_groups.find((g) => g.id === groupId);
  let g = db.supermarket_groups.find((x) => sameName(x.name, name));
  if (!g) {
    g = { id: uuid(), name, created_at: nowIso() };
    db.supermarket_groups.push(g);
  }
  return g;
}

const coord = (v: unknown) => (v === '' || v == null ? null : Number(v));

const supermarkets: Record<string, Handler> = {
  async groups() {
    const db = await readDb();
    return db.supermarket_groups
      .map((g) => ({ id: g.id, name: g.name, branch_count: db.supermarkets.filter((s) => s.group_id === g.id).length }))
      .sort((a, b) => asc(a.name, b.name));
  },

  async renameGroup({ params, body }) {
    const name = str(body.name).trim();
    if (!name || name.length > 150) throw bad('Enter a supermarket name');
    return mutate(`Rename supermarket to ${name}`, (db) => {
      const g = db.supermarket_groups.find((x) => x.id === params.id);
      if (!g) throw notFound('Supermarket not found');
      g.name = name;
      for (const s of db.supermarkets) if (s.group_id === g.id) { s.name = name; s.updated_at = nowIso(); }
      return g;
    });
  },

  async list({ query }) {
    const db = await readDb();
    const status = query.get('status');
    const search = (query.get('search') || '').toLowerCase();
    return db.supermarkets
      .map((s) => ({ ...s, name: groupOf(db, s)?.name ?? s.name, consignment_stock: consignmentStock(db, s.id) }))
      .filter((s) => !status || s.status === status)
      .filter((s) => !search || [s.name, s.branch, s.address, s.tin, s.code].some((v) => (v ?? '').toLowerCase().includes(search)))
      .sort((a, b) => desc(a.created_at, b.created_at) || asc(a.name, b.name));
  },

  async get({ params }) {
    const db = await readDb();
    const s = smById(db, params.id);
    if (!s) throw notFound();
    const deliveries = db.deliveries
      .filter((d) => d.supermarket_id === s.id)
      .sort((a, b) => desc(a.delivery_date, b.delivery_date))
      .map((d) => ({ ...d, qty_balance: balance(d), balance: balance(d) }));
    const payments = db.payments.filter((p) => p.supermarket_id === s.id).sort((a, b) => desc(a.payment_date, b.payment_date));
    return { ...s, name: groupOf(db, s)?.name ?? s.name, consignment_stock: consignmentStock(db, s.id), deliveries, payments };
  },

  async create({ body }) {
    const name = validateSupermarket(body);
    return created(await mutate(`Add supermarket ${name}`, (db) => {
      const code = 'SM' + String(nextSequence(db, 'supermarket_code')).padStart(3, '0');
      const g = chooseGroup(db, name, body.group_id);
      if (!g) throw bad('Selected supermarket was not found');
      const now = nowIso();
      const row: SupermarketRow = {
        id: uuid(), code, name: g.name, group_id: g.id,
        branch: strOrNull(body.branch), tin: strOrNull(body.tin), contact_name: strOrNull(body.contact_name),
        phone: strOrNull(body.phone), email: strOrNull(body.email), address: strOrNull(body.address),
        lat: coord(body.lat), lng: coord(body.lng),
        credit_limit: blank(body.credit_limit) && body.credit_limit !== 0 ? 20000 : round2(num(body.credit_limit)),
        outstanding: 0,
        status: (str(body.status) || 'Active') as SupermarketRow['status'],
        payment_terms: str(body.payment_terms) || 'Consignment',
        created_at: now, updated_at: now,
      };
      db.supermarkets.push(row);
      return row;
    }));
  },

  async update({ params, body }) {
    const name = validateSupermarket(body);
    return mutate(`Update supermarket ${name}`, (db) => {
      const s = smById(db, params.id);
      if (!s) throw notFound();
      const g = chooseGroup(db, name, body.group_id);
      if (!g) throw notFound();
      Object.assign(s, {
        name: g.name, group_id: g.id,
        branch: strOrNull(body.branch), tin: strOrNull(body.tin), contact_name: strOrNull(body.contact_name),
        phone: strOrNull(body.phone), email: strOrNull(body.email), address: strOrNull(body.address),
        lat: coord(body.lat), lng: coord(body.lng),
        credit_limit: body.credit_limit === undefined || body.credit_limit === '' ? s.credit_limit : round2(num(body.credit_limit)),
        status: (str(body.status) || s.status) as SupermarketRow['status'],
        payment_terms: body.payment_terms == null || body.payment_terms === '' ? s.payment_terms : str(body.payment_terms),
        updated_at: nowIso(),
      });
      return s;
    });
  },

  async remove({ params }) {
    return mutate('Delete supermarket', (db) => {
      const s = smById(db, params.id);
      if (!s) throw notFound();
      // The old database's foreign keys refused this; keep records consistent.
      const used = db.deliveries.some((d) => d.supermarket_id === s.id)
        || db.payments.some((p) => p.supermarket_id === s.id)
        || db.outlet_followups.some((f) => f.supermarket_id === s.id);
      if (used) throw bad('This supermarket has deliveries, payments or follow-ups, so it can\'t be deleted. Set it to Inactive instead.');
      db.supermarkets = db.supermarkets.filter((x) => x.id !== s.id);
      // Drop the parent supermarket too once its last branch is gone, so it
      // doesn't linger in the "Supermarket" picker.
      if (s.group_id && !db.supermarkets.some((x) => x.group_id === s.group_id)) {
        db.supermarket_groups = db.supermarket_groups.filter((g) => g.id !== s.group_id);
      }
      return { success: true };
    });
  },
};

// ── Deliveries ─────────────────────────────────────────────────────────
const deliveries: Record<string, Handler> = {
  async list({ query }) {
    const db = await readDb();
    const smId = query.get('supermarket_id');
    const status = query.get('status');
    return db.deliveries
      .filter((d) => (!smId || d.supermarket_id === smId) && (!status || d.status === status) && smById(db, d.supermarket_id))
      .sort((a, b) => desc(a.delivery_date, b.delivery_date) || desc(a.created_at, b.created_at))
      .map((d) => deliveryOut(db, d, 'list'));
  },

  async get({ params }) {
    const db = await readDb();
    const d = db.deliveries.find((x) => x.id === params.id);
    if (!d) throw notFound();
    return deliveryOut(db, d, 'detail');
  },

  async create({ body }) {
    if (!isUuid(body.supermarket_id)) throw bad('supermarket_id must be a valid id');
    if (!(isFloat(body.qty_delivered) && Number(body.qty_delivered) > 0)) throw bad('qty_delivered must be a positive number');
    const qty = round2(num(body.qty_delivered));
    return created(await mutate('Record delivery', (db) => {
      const stock = db.warehouse_stock;
      if (stock.current_qty < qty) throw bad(`Insufficient warehouse stock. Available: ${stock.current_qty} KG`);
      const fs_number = 'FS-' + String(nextSequence(db, 'delivery_fs_number')).padStart(4, '0');
      const sm = smById(db, str(body.supermarket_id));
      if (!sm) throw notFound('Supermarket not found');
      const price = latestPrice(db);
      const date = dateOnly(body.delivery_date) || todayEAT();
      const now = nowIso();

      // qty_sold starts at 0; the receivable is posted in full immediately
      // (trade-credit terms). See backend/routes/deliveries.js.
      const d: DeliveryRow = {
        id: uuid(), fs_number, supermarket_id: sm.id, qty_delivered: qty, qty_sold: 0, qty_returned: 0,
        delivery_date: date, driver: strOrNull(body.driver), status: 'Delivered', notes: strOrNull(body.notes),
        created_at: now, updated_at: now,
      };
      db.deliveries.push(d);
      sm.outstanding = round2(sm.outstanding + qty * price);
      db.inventory_transactions.push({
        id: uuid(), ref: 'INV-' + Date.now(), type: 'stock_out', qty, note: `Delivery ${fs_number}`,
        delivery_id: d.id, transaction_date: date, created_at: now,
      });
      stock.current_qty = round2(stock.current_qty - qty);
      stock.updated_at = now;
      return deliveryOut(db, d);
    }));
  },

  async reportSales({ params, body }) {
    if (!blank(body.qty_sold) && !(isFloat(body.qty_sold) && Number(body.qty_sold) >= 0)) throw bad('qty_sold must be zero or more');
    if (!blank(body.qty_returned) && !(isFloat(body.qty_returned) && Number(body.qty_returned) >= 0)) throw bad('qty_returned must be zero or more');
    return mutate('Report sales', (db) => {
      const d = db.deliveries.find((x) => x.id === params.id);
      if (!d) throw notFound('Delivery not found');
      const sold = round2(num(body.qty_sold));
      const returned = round2(num(body.qty_returned));
      if (sold + returned > d.qty_delivered) throw bad('Sold + returned cannot exceed delivered quantity');

      const price = latestPrice(db);
      const addSold = round2(sold - d.qty_sold);
      const addReturned = round2(returned - d.qty_returned);
      const now = nowIso();
      d.qty_sold = sold;
      d.qty_returned = returned;
      d.updated_at = now;

      // Revenue ledger only; outstanding was already invoiced at delivery.
      if (addSold !== 0) {
        db.sales_reports.push({
          id: uuid(), delivery_id: d.id, supermarket_id: d.supermarket_id, qty_sold: addSold,
          price_per_kg: price, report_date: todayEAT(), notes: strOrNull(body.notes), created_at: now,
        });
      }
      // Returned goods go back to stock and are credited off the receivable.
      if (addReturned > 0) {
        db.inventory_transactions.push({
          id: uuid(), ref: 'RET-' + Date.now(), type: 'return', qty: addReturned,
          note: `Return from delivery ${d.fs_number}`, delivery_id: d.id, transaction_date: todayEAT(), created_at: now,
        });
        db.warehouse_stock.current_qty = round2(db.warehouse_stock.current_qty + addReturned);
        db.warehouse_stock.updated_at = now;
        const sm = smById(db, d.supermarket_id);
        if (sm) sm.outstanding = round2(Math.max(0, sm.outstanding - addReturned * price));
      }
      return deliveryOut(db, d);
    });
  },

  // Fully reverses a delivery — see the long note in backend/routes/deliveries.js.
  async remove({ params }) {
    return mutate('Delete delivery', (db) => {
      const d = db.deliveries.find((x) => x.id === params.id);
      if (!d) throw notFound('Delivery not found');
      const price = latestPrice(db, d.delivery_date);
      const netQty = round2(d.qty_delivered - d.qty_returned);
      const sm = smById(db, d.supermarket_id);
      if (sm) sm.outstanding = round2(Math.max(0, sm.outstanding - netQty * price));
      db.warehouse_stock.current_qty = round2(db.warehouse_stock.current_qty + netQty);
      db.warehouse_stock.updated_at = nowIso();
      db.sales_reports = db.sales_reports.filter((r) => r.delivery_id !== d.id);
      db.inventory_transactions = db.inventory_transactions.filter((t) => t.delivery_id !== d.id);
      db.deliveries = db.deliveries.filter((x) => x.id !== d.id);
      return { success: true };
    });
  },
};

// ── Inventory & pricing ────────────────────────────────────────────────
const inventory: Record<string, Handler> = {
  async summary() {
    const db = await readDb();
    const sum = (f: (d: DeliveryRow) => number) => round2(db.deliveries.reduce((s, d) => s + f(d), 0));
    return {
      ...db.warehouse_stock,
      total_distributed: sum((d) => d.qty_delivered),
      at_supermarkets: sum(balance),
      total_returned: sum((d) => d.qty_returned),
    };
  },
  async transactions() {
    const db = await readDb();
    return [...db.inventory_transactions].sort((a, b) => desc(a.transaction_date, b.transaction_date) || desc(a.created_at, b.created_at));
  },
  async stockIn({ body }) {
    if (!(isFloat(body.qty) && Number(body.qty) > 0)) throw bad('Invalid quantity');
    const qty = round2(num(body.qty));
    return created(await mutate(`Stock in ${qty} KG`, (db) => {
      const ref = 'INV-' + Date.now();
      const now = nowIso();
      db.inventory_transactions.push({
        id: uuid(), ref, type: 'stock_in', qty, note: str(body.note),
        delivery_id: null, transaction_date: dateOnly(body.transaction_date) || todayEAT(), created_at: now,
      });
      const s = db.warehouse_stock;
      s.current_qty = round2(s.current_qty + qty);
      s.total_received = round2(s.total_received + qty);
      s.updated_at = now;
      return { success: true, ref, stock: s };
    }));
  },
  async price() {
    const db = await readDb();
    return latestPriceRow(db) ?? { price_per_kg: 85 };
  },
  async setPrice({ body }) {
    if (!(isFloat(body.price_per_kg) && Number(body.price_per_kg) > 0)) throw bad('Invalid price');
    return created(await mutate(`Set price ${body.price_per_kg}/KG`, (db) => {
      const row = {
        id: uuid(), price_per_kg: round2(num(body.price_per_kg)),
        effective_date: dateOnly(body.effective_date) || todayEAT(), notes: str(body.notes), created_at: nowIso(),
      };
      db.pricing.push(row);
      return row;
    }));
  },
};

// ── Payments ───────────────────────────────────────────────────────────
const payments: Record<string, Handler> = {
  async list({ query }) {
    const db = await readDb();
    const smId = query.get('supermarket_id');
    return db.payments
      .filter((p) => (!smId || p.supermarket_id === smId) && smById(db, p.supermarket_id))
      .sort((a, b) => desc(a.payment_date, b.payment_date) || desc(a.created_at, b.created_at))
      .map((p) => {
        const s = smById(db, p.supermarket_id)!;
        return { ...p, supermarket_name: s.name, supermarket_branch: s.branch, supermarket_code: s.code };
      });
  },
  async create({ body }) {
    if (!isUuid(body.supermarket_id)) throw bad('supermarket_id must be a valid id');
    if (!(isFloat(body.amount) && Number(body.amount) > 0)) throw bad('amount must be a positive number');
    const amount = round2(num(body.amount));
    return created(await mutate(`Record payment ${amount}`, (db) => {
      const sm = smById(db, str(body.supermarket_id));
      if (!sm) throw notFound('Supermarket not found');
      if (sm.outstanding <= 0) throw bad('No outstanding balance for this supermarket');
      if (amount > sm.outstanding) throw bad(`Payment exceeds outstanding balance (${sm.outstanding.toFixed(2)})`);
      const ref = 'PAY-' + String(nextSequence(db, 'payment_ref')).padStart(3, '0');
      const row = {
        id: uuid(), ref, supermarket_id: sm.id, amount, payment_date: dateOnly(body.payment_date) || todayEAT(),
        method: str(body.method) || 'Bank Transfer', reference_no: strOrNull(body.reference_no), notes: strOrNull(body.notes),
        created_at: nowIso(),
      };
      db.payments.push(row);
      sm.outstanding = round2(sm.outstanding - amount);
      return { ...row, supermarket_name: sm.name };
    }));
  },
};

// ── Reports ────────────────────────────────────────────────────────────
const DAY = 86_400_000;
const daysSince = (date: string) => Math.floor((Date.now() - Date.parse(date + 'T00:00:00Z')) / DAY);
const maxOf = (xs: string[]) => (xs.length ? xs.reduce((m, x) => (x > m ? x : m)) : null);

function truncDate(date: string, period: string): string {
  if (period === 'daily') return date;
  if (period === 'weekly') {
    const t = new Date(date + 'T00:00:00Z');
    const dow = (t.getUTCDay() + 6) % 7; // Monday = 0, like Postgres DATE_TRUNC('week')
    return new Date(t.getTime() - dow * DAY).toISOString().slice(0, 10);
  }
  return date.slice(0, 7) + '-01';
}

const reports: Record<string, Handler> = {
  async dashboard() {
    const db = await readDb();
    const active = db.supermarkets.filter((s) => s.status === 'Active');
    const lineValue = (r: { qty_sold: number; price_per_kg: number }) => r.qty_sold * r.price_per_kg;
    return {
      warehouse: { current_qty: db.warehouse_stock.current_qty, total_received: db.warehouse_stock.total_received },
      receivables: {
        total: round2(active.reduce((s, x) => s + x.outstanding, 0)),
        over_limit: active.filter((s) => s.outstanding > s.credit_limit).length,
        near_limit: active.filter((s) => s.outstanding > s.credit_limit * 0.8 && s.outstanding <= s.credit_limit).length,
      },
      sales: {
        total_kg: round2(db.sales_reports.reduce((s, r) => s + r.qty_sold, 0)),
        total_revenue: round2(db.sales_reports.reduce((s, r) => s + lineValue(r), 0)),
      },
      top_supermarkets: db.supermarkets
        .map((s) => {
          const rs = db.sales_reports.filter((r) => r.supermarket_id === s.id);
          return { id: s.id, name: s.name, total_sold: round2(rs.reduce((a, r) => a + r.qty_sold, 0)), revenue: round2(rs.reduce((a, r) => a + lineValue(r), 0)) };
        })
        .sort((a, b) => b.total_sold - a.total_sold)
        .slice(0, 5),
      dormant_supermarkets: active
        .map((s) => {
          const last = maxOf(db.deliveries.filter((d) => d.supermarket_id === s.id).map((d) => d.delivery_date));
          return { id: s.id, name: s.name, last_delivery: last, days_since: last ? daysSince(last) : null };
        })
        .filter((s) => s.days_since === null || s.days_since > 30)
        .sort((a, b) => (a.days_since === null ? -1 : b.days_since === null ? 1 : b.days_since - a.days_since)),
    };
  },

  async aging() {
    const db = await readDb();
    const weekAgo = new Date(Date.now() - 7 * DAY).toISOString().slice(0, 10);
    return db.supermarkets
      .filter((s) => s.status === 'Active')
      .map((s) => {
        const ps = db.payments.filter((p) => p.supermarket_id === s.id);
        return {
          name: s.name, code: s.code, outstanding: s.outstanding, credit_limit: s.credit_limit,
          paid_last_7: round2(ps.filter((p) => p.payment_date >= weekAgo).reduce((a, p) => a + p.amount, 0)),
          last_payment_date: maxOf(ps.map((p) => p.payment_date)),
          last_delivery_date: maxOf(db.deliveries.filter((d) => d.supermarket_id === s.id).map((d) => d.delivery_date)),
        };
      })
      .sort((a, b) => b.outstanding - a.outstanding);
  },

  async salesTrend({ query }) {
    const db = await readDb();
    const period = query.get('period') || 'monthly';
    const buckets = new Map<string, { qty: number; rev: number; sms: Set<string> }>();
    for (const r of db.sales_reports) {
      const key = truncDate(r.report_date, period);
      const b = buckets.get(key) ?? { qty: 0, rev: 0, sms: new Set<string>() };
      b.qty += r.qty_sold;
      b.rev += r.qty_sold * r.price_per_kg;
      b.sms.add(r.supermarket_id);
      buckets.set(key, b);
    }
    return [...buckets.entries()]
      .sort((a, b) => desc(a[0], b[0]))
      .slice(0, 12)
      .map(([p, b]) => ({ period: p, qty_sold: round2(b.qty), revenue: round2(b.rev), active_supermarkets: b.sms.size }));
  },
};

// ── Follow-ups (calendar) ──────────────────────────────────────────────
function validateFollowup(b: Body) {
  if (!isUuid(b.supermarket_id)) throw bad('Select an outlet');
  if (!['payment', 'delivery'].includes(str(b.kind))) throw bad('Choose payment or delivery');
  const date = str(b.scheduled_date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) throw bad('Enter a valid date');
  if (b.notes != null && (typeof b.notes !== 'string' || b.notes.length > 1000)) throw bad('Notes must be at most 1000 characters');
}

const followups: Record<string, Handler> = {
  async list() {
    const db = await readDb();
    return db.outlet_followups
      .filter((f) => smById(db, f.supermarket_id))
      .sort((a, b) => asc(a.scheduled_date, b.scheduled_date) || asc(a.created_at, b.created_at))
      .map((f) => {
        const s = smById(db, f.supermarket_id)!;
        return { ...f, supermarket_name: s.name, supermarket_branch: s.branch, supermarket_code: s.code, supermarket_phone: s.phone };
      });
  },
  async create({ body }) {
    validateFollowup(body);
    return created(await mutate('Add follow-up', (db) => {
      if (!smById(db, str(body.supermarket_id))) throw bad('Select an outlet');
      const now = nowIso();
      const row: FollowupRow = {
        id: uuid(), supermarket_id: str(body.supermarket_id), kind: str(body.kind) as FollowupRow['kind'],
        scheduled_date: str(body.scheduled_date), notes: str(body.notes).trim(), completed: false, created_at: now, updated_at: now,
      };
      db.outlet_followups.push(row);
      return { id: row.id };
    }));
  },
  async update({ params, body }) {
    validateFollowup(body);
    if (typeof body.completed !== 'boolean') throw bad('Invalid status');
    return mutate('Update follow-up', (db) => {
      const f = db.outlet_followups.find((x) => x.id === params.id);
      if (!f) throw notFound('Follow-up not found');
      Object.assign(f, {
        supermarket_id: str(body.supermarket_id), kind: str(body.kind), scheduled_date: str(body.scheduled_date),
        notes: str(body.notes).trim(), completed: body.completed, updated_at: nowIso(),
      });
      return { id: f.id };
    });
  },
};

// ── Route table ────────────────────────────────────────────────────────
const routes: Array<[string, string, Handler]> = [
  ['GET', '/health', async () => ({ status: 'ok', time: nowIso(), service: 'Tsion ERP (GitHub storage)' })],
  ['GET', '/meta/company', async () => {
    const { name, phone, address, tin, tagline, vatMode, vatRate } = COMPANY;
    return { name, phone, address, tin, tagline, vatMode, vatRate };
  }],

  ['GET', '/supermarkets/groups', supermarkets.groups],
  ['PUT', '/supermarkets/groups/:id', supermarkets.renameGroup],
  ['GET', '/supermarkets', supermarkets.list],
  ['GET', '/supermarkets/:id', supermarkets.get],
  ['POST', '/supermarkets', supermarkets.create],
  ['PUT', '/supermarkets/:id', supermarkets.update],
  ['DELETE', '/supermarkets/:id', supermarkets.remove],

  ['GET', '/deliveries', deliveries.list],
  ['GET', '/deliveries/:id', deliveries.get],
  ['POST', '/deliveries', deliveries.create],
  ['PATCH', '/deliveries/:id/sales', deliveries.reportSales],
  ['DELETE', '/deliveries/:id', deliveries.remove],

  ['GET', '/inventory/summary', inventory.summary],
  ['GET', '/inventory/transactions', inventory.transactions],
  ['POST', '/inventory/stock-in', inventory.stockIn],
  ['GET', '/inventory/price', inventory.price],
  ['POST', '/inventory/price', inventory.setPrice],

  ['GET', '/payments', payments.list],
  ['POST', '/payments', payments.create],

  ['GET', '/reports/dashboard', reports.dashboard],
  ['GET', '/reports/aging', reports.aging],
  ['GET', '/reports/sales-trend', reports.salesTrend],

  ['GET', '/followups', followups.list],
  ['POST', '/followups', followups.create],
  ['PATCH', '/followups/:id', followups.update],

  ['GET', '/uploads/attachments', async () => []],
];

function match(pattern: string, path: string): Record<string, string> | null {
  const p = pattern.split('/');
  const a = path.split('/');
  if (p.length !== a.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < p.length; i++) {
    if (p[i].startsWith(':')) params[p[i].slice(1)] = decodeURIComponent(a[i]);
    else if (p[i] !== a[i]) return null;
  }
  return params;
}

export async function handle(method: string, url: string, body?: unknown): Promise<Result> {
  const [path, qs = ''] = url.split('?');
  const clean = path.replace(/\/+$/, '') || '/';
  for (const [m, pattern, handler] of routes) {
    if (m !== method) continue;
    const params = match(pattern, clean);
    if (!params) continue;
    const out = await handler({ params, query: new URLSearchParams(qs), body: (body ?? {}) as Body });
    return out && typeof out === 'object' && 'status' in out && 'body' in out ? (out as Result) : ok(out);
  }
  throw new HttpError(404, `Unknown request: ${method} ${clean}`);
}
