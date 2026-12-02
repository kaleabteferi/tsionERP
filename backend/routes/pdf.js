// ─────────────────────────────────────────────────────────────────
// Document generation — delivery notes, sales receipts, receipt
// attachments, delivery orders and price-change letters.
//
// Layout follows common international invoice practice (seller/buyer
// blocks, numbered line items, totals with tax shown separately, and
// Gregorian and English Ethiopian-calendar dates).
// ─────────────────────────────────────────────────────────────────

const router      = require('express').Router();
const fs          = require('fs');
const path        = require('path');
const db          = require('../db');
const PDFDocument = require('pdfkit');
const COMPANY     = require('../config/company');
const { formatEthiopian } = require('../lib/ethiopianDate');
const { amountToWords }   = require('../lib/amountWords');

// ── Palette (matches the app) ────────────────────────────────────
const CRIMSON = '#8B1A1A';   // letterhead / stamp colour
const PADDY   = '#292D27';   // charcoal
const GRAIN   = '#B8862B';   // parboiled-grain amber
const INK     = '#1B2420';
const MUTED   = '#5F6B65';
const FAINT   = '#70786F';
const RULE    = '#E1E5DC';
const WASH    = '#F3F5F0';
const WHITE   = '#FFFFFF';

const W = 595.28;            // A4
const H = 841.89;
const M = 40;                // page margin
const CW = W - M * 2;        // content width

const FONT_DIR   = path.join(__dirname, '../assets/fonts');
const STAMP_PATH = path.join(__dirname, '../../assets/company-stamp.png');
const PRODUCT    = 'Tsion Parboiled Brown Rice';

// ── Formatting ───────────────────────────────────────────────────
const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

function birr(n) {
  return 'ETB ' + round2(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function money(n) {
  return round2(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function qty(n) {
  return (parseFloat(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}
function gDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
}
function eDate(d) {
  return d ? formatEthiopian(d) : '—';
}
function parseDate(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;
  const t = Date.parse(s);
  return Number.isNaN(t) ? null : new Date(t);
}

// VAT presentation. Prices in this system have always been stored as the
// selling price per KG; VAT_MODE decides how that price is presented.
//   inclusive → price already contains VAT; totals unchanged, VAT shown
//   exclusive → VAT added on top (opt-in; changes the payable total)
//   exempt    → exempt supply, no VAT
//   none      → seller not VAT-registered, no VAT lines at all
function taxBreakdown(gross) {
  const rate = COMPANY.vatRate / 100;
  const amount = round2(gross);
  switch (COMPANY.vatMode) {
    case 'inclusive': {
      const net = round2(amount / (1 + rate));
      return { mode: 'inclusive', net, vat: round2(amount - net), total: amount };
    }
    case 'exclusive': {
      const vat = round2(amount * rate);
      return { mode: 'exclusive', net: amount, vat, total: round2(amount + vat) };
    }
    case 'exempt':
      return { mode: 'exempt', net: amount, vat: 0, total: amount };
    default:
      return { mode: 'none', net: amount, vat: 0, total: amount };
  }
}

// ── PDF plumbing ─────────────────────────────────────────────────
function newDoc(title) {
  const doc = new PDFDocument({
    size: 'A4', margin: 0, bufferPages: true,
    info: { Title: title, Author: COMPANY.name, Creator: 'Tsion ERP' },
  });
  doc.registerFont('Body', 'Helvetica');
  doc.registerFont('Bold', 'Helvetica-Bold');
  doc.registerFont('Ethiopic', path.join(FONT_DIR, 'NotoSansEthiopic_400Regular.ttf'));
  doc.registerFont('EthiopicBold', path.join(FONT_DIR, 'NotoSansEthiopic_700Bold.ttf'));
  doc.font('Body');
  return doc;
}

function streamToBuffer(doc) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });
}

// Streams the generated PDF straight to the response (nothing reads a
// stored copy back, so nothing is persisted).
function send(res, name, buffer) {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${name.replace(/"/g, '')}"`);
  res.setHeader('Content-Length', String(buffer.length));
  res.send(buffer);
}

async function finish(doc, res, name) {
  const done = streamToBuffer(doc);
  stampFooters(doc);
  doc.end();
  send(res, name, await done);
}

function oneLine(value) {
  const normalized = String(value == null || value === '' ? '—' : value)
    .replace(/\s+/g, ' ')
    .trim();
  return normalized || '—';
}

// PDF's built-in Helvetica uses WinAnsi encoding. Keep it for Latin text,
// but use the embedded Unicode font whenever a field contains characters
// that Helvetica cannot represent, including Amharic.
function fontFor(value, font = 'Body') {
  const outsideWinAnsi = /[^\x00-\xff\u0152\u0153\u0160\u0161\u0178\u017d\u017e\u0192\u02c6\u02dc\u2013\u2014\u2018\u2019\u201a\u201c\u201d\u201e\u2020\u2021\u2022\u2026\u2030\u2039\u203a\u20ac\u2122]/;
  return outsideWinAnsi.test(String(value ?? '')) ? (font === 'Bold' ? 'EthiopicBold' : 'Ethiopic') : font;
}

function ellipsize(doc, value, width) {
  if (doc.widthOfString(value) <= width) return value;

  const suffix = '…';
  const available = width - doc.widthOfString(suffix);
  if (available <= 0) return suffix;

  const chars = Array.from(value);
  let low = 0;
  let high = chars.length;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (doc.widthOfString(chars.slice(0, mid).join('')) <= available) low = mid;
    else high = mid - 1;
  }
  return chars.slice(0, low).join('').trimEnd() + suffix;
}

function text(doc, str, x, y, { font = 'Body', size = 8.5, color = INK, ...opts } = {}) {
  const value = oneLine(str);
  doc.font(fontFor(value, font)).fontSize(size).fillColor(color);
  const rendered = opts.ellipsis && Number.isFinite(opts.width)
    ? ellipsize(doc, value, opts.width)
    : value;
  doc.text(rendered, x, y, { lineBreak: false, ...opts });
}

function theme(bw) {
  return bw ? { accent: '#222222', deep: '#222222', tint: '#EFEFEF', highlight: '#777777' } : { accent: CRIMSON, deep: PADDY, tint: WASH, highlight: '#B3C97B' };
}

// Keep document sections above the footer; continue on a fresh page when needed.
function ensureSpace(doc, y, height) {
  if (y + height <= H - 55) return y;
  doc.addPage();
  return M;
}

// ── Building blocks ──────────────────────────────────────────────

// Letterhead + document title + meta row. Returns next y.
function header(doc, t, { titleEn, titleAm, docNo, date, copy }) {
  const top = 34;

  // Brand mark
  doc.roundedRect(M, top, 38, 38, 6).fill(t.accent);
  text(doc, 'T', M, top + 5, { font: 'Bold', size: 20, color: WHITE, width: 38, align: 'center' });

  text(doc, COMPANY.name, M + 48, top, { font: 'Bold', size: 12, width: 245, ellipsis: true });
  text(doc, COMPANY.tagline, M + 48, top + 18, { size: 7.5, color: MUTED, width: 245, ellipsis: true });
  const contact = [COMPANY.phone, COMPANY.email, COMPANY.address].filter(Boolean).join('   |   ');
  text(doc, contact, M + 48, top + 29, { size: 7.5, color: MUTED, width: 245, ellipsis: true });

  text(doc, titleEn, W - M - 190, top - 2, { font: 'Bold', size: 16, color: t.deep, width: 190, align: 'right', ellipsis: true });

  // Rule: short accent bar, hairline across
  let y = top + 52;
  doc.rect(M, y, CW, 0.6).fill(RULE);
  doc.rect(M, y - 1, 96, 2.4).fill(t.accent);
  doc.rect(M + 96, y - 1, 24, 2.4).fill(t.highlight);
  y += 10;

  const cells = [
    ['Document no.', docNo],
    ['Date (G.C.)', gDate(date)],
    ['Date (E.C.)', eDate(date)],
    ['Copy', copy],
  ];
  const cw = CW / cells.length;
  cells.forEach(([label, value], i) => {
    text(doc, label, M + i * cw, y, { size: 7, color: FAINT, width: cw - 8 });
    text(doc, value, M + i * cw, y + 10, { font: 'Bold', size: 9, width: cw - 8, ellipsis: true });
  });
  return y + 34;
}

// Seller / buyer blocks. Returns next y.
function parties(doc, t, y, buyer, { buyerTitle = 'Buyer' } = {}) {
  const gap = 14;
  const bw = (CW - gap) / 2;
  const seller = [
    ['Name', COMPANY.name],
    ['TIN', COMPANY.tin || 'Not set — add COMPANY_TIN'],
    ...(COMPANY.vatNo ? [['VAT reg. no.', COMPANY.vatNo]] : []),
    ['Address', COMPANY.address],
    ['Phone', COMPANY.phone],
  ];
  // Measure wrapped values instead of forcing long names or TINs onto
  // the next row (or silently truncating business identifiers).
  const valueWidth = bw - 84;
  const heights = [seller, buyer].map(items => items.map(([, value]) => {
    const content = oneLine(value);
    doc.font(fontFor(content)).fontSize(8.5);
    return Math.max(13, doc.heightOfString(content, { width: valueWidth }) + 3);
  }));
  const bh = 32 + Math.max(...heights.map(side => side.reduce((sum, h) => sum + h, 0)));
  y = ensureSpace(doc, y, bh + 12);

  [[`Seller`, seller, M], [buyerTitle, buyer, M + bw + gap]].forEach(([title, items, x], side) => {
    doc.roundedRect(x, y, bw, bh, 8).lineWidth(0.6).strokeColor(RULE).stroke();
    text(doc, title, x + 10, y + 8, { font: 'Bold', size: 8.5, color: t.deep });
    let ry = y + 26;
    items.forEach(([label, value], i) => {
      text(doc, label, x + 10, ry, { size: 7.5, color: FAINT, width: 62 });
      const content = oneLine(value);
      doc.font(fontFor(content)).fontSize(8.5).fillColor(INK).text(content, x + 74, ry, { width: valueWidth });
      ry += heights[side][i];
    });
  });
  return y + bh + 12;
}

// Horizontal reference strip (FS No., machine, etc.). Returns next y.
function refStrip(doc, t, y, items) {
  const h = 32;
  y = ensureSpace(doc, y, h + 12);
  doc.roundedRect(M, y, CW, h, 6).fill(t.tint);
  const cw = CW / items.length;
  items.forEach(([label, value], i) => {
    const x = M + i * cw + 10;
    text(doc, label, x, y + 6, { size: 7, color: FAINT, width: cw - 14 });
    text(doc, value, x, y + 16, { font: 'Bold', size: 8.5, width: cw - 14, ellipsis: true });
  });
  return y + h + 12;
}

function sectionTitle(doc, t, y, label) {
  y = ensureSpace(doc, y, 55);
  text(doc, label, M, y, { font: 'Bold', size: 9, color: t.deep });
  return y + 15;
}

// Table. cols: [{ h, w, a }] — widths must sum to CW. Returns next y.
function table(doc, t, y, cols, rows) {
  const rowH = 20;
  const drawHeader = () => {
    doc.rect(M, y, CW, rowH).fill(t.deep);
    let x = M;
    cols.forEach((c) => {
      text(doc, c.h, x + 6, y + 6, { font: 'Bold', size: 7.5, color: WHITE, width: c.w - 12, align: c.a || 'left', ellipsis: true });
      x += c.w;
    });
    y += rowH;
  };
  y = ensureSpace(doc, y, rowH * 2);
  drawHeader();
  rows.forEach((r, ri) => {
    const height = Math.max(rowH, ...cols.map((c, ci) => {
      const content = oneLine(r[ci]);
      doc.font(fontFor(content)).fontSize(8.5);
      return doc.heightOfString(content, { width: c.w - 12 }) + 10;
    }));
    if (y + height > H - 55) { doc.addPage(); y = M; drawHeader(); }
    if (ri % 2 === 1) doc.rect(M, y, CW, height).fill(t.tint);
    let cx = M;
    cols.forEach((c, ci) => {
      const content = oneLine(r[ci]);
      doc.font(fontFor(content)).fontSize(8.5).fillColor(INK).text(content, cx + 6, y + 5, { width: c.w - 12, align: c.a || 'left' });
      cx += c.w;
    });
    y += height;
  });
  doc.rect(M, y, CW, 0.6).fill(RULE);
  return y + 10;
}

// Totals on the right, amount in words on the left. Returns next y.
function totals(doc, t, y, tax) {
  y = ensureSpace(doc, y, 100);
  const bw = 230;
  const bx = W - M - bw;
  const lines = [];
  const rateLabel = `${qty(COMPANY.vatRate)}%`;
  if (tax.mode === 'inclusive') {
    lines.push(['Taxable amount (excl. VAT)', money(tax.net)]);
    lines.push([`VAT ${rateLabel} (included)`, money(tax.vat)]);
  } else if (tax.mode === 'exclusive') {
    lines.push(['Subtotal (excl. VAT)', money(tax.net)]);
    lines.push([`VAT ${rateLabel}`, money(tax.vat)]);
  } else if (tax.mode === 'exempt') {
    lines.push(['Subtotal', money(tax.net)]);
    lines.push(['VAT', 'Exempt supply']);
  }

  let ty = y;
  lines.forEach(([label, value]) => {
    text(doc, label, bx + 10, ty + 4, { size: 8.5, color: MUTED, width: 140 });
    text(doc, value, bx + 140, ty + 4, { size: 8.5, width: bw - 150, align: 'right' });
    ty += 17;
  });
  doc.roundedRect(bx, ty, bw, 28, 5).fill(t.deep);
  text(doc, tax.mode === 'none' ? 'Total payable' : 'Total payable (ETB)', bx + 10, ty + 9, { font: 'Bold', size: 9, color: WHITE, width: 120 });
  text(doc, birr(tax.total), bx + 110, ty + 7.5, { font: 'Bold', size: 11.5, color: WHITE, width: bw - 120, align: 'right' });
  const blockBottom = ty + 28;

  text(doc, 'Amount in words', M, y + 4, { size: 7, color: FAINT });
  doc.font('Bold').fontSize(9).fillColor(INK)
     .text(amountToWords(tax.total), M, y + 15, { width: CW - bw - 24, lineGap: 2 });
  return Math.max(blockBottom, doc.y) + 14;
}

// Bordered notice with an accent bar. Returns next y.
function notice(doc, t, y, lines) {
  const body = lines.filter(Boolean).join('\n');
  doc.font(fontFor(body)).fontSize(7.5);
  const h = doc.heightOfString(body, { width: CW - 22, lineGap: 1.5 }) + 14;
  y = ensureSpace(doc, y, h);
  doc.rect(M, y, CW, h).fill(t.tint);
  doc.rect(M, y, 2.5, h).fill(t.highlight);
  doc.fillColor(MUTED).text(body, M + 12, y + 7, { width: CW - 22, lineGap: 1.5 });
  return y + h + 14;
}

// Signature row. Optionally stamps the company seal over the last block.
function signatures(doc, t, y, labels, { stamp = false } = {}) {
  y = ensureSpace(doc, y, 90);
  const gap = 18;
  const sw = (CW - gap * (labels.length - 1)) / labels.length;
  labels.forEach((label, i) => {
    const x = M + i * (sw + gap);
    text(doc, label, x, y, { font: 'Bold', size: 8, color: t.deep, width: sw });
    ['Name', 'Signature', 'Date'].forEach((f, k) => {
      const ly = y + 24 + k * 20;
      text(doc, f, x, ly - 9, { size: 7, color: FAINT });
      doc.rect(x + 46, ly, sw - 46, 0.6).fill(MUTED);
    });
  });
  if (stamp && fs.existsSync(STAMP_PATH)) {
    try {
      const size = 92;
      doc.image(STAMP_PATH, W - M - size, y - 8, { fit: [size, size] });
    } catch { /* stamp is optional */ }
  }
  return y + 84;
}

function watermark(doc, label) {
  doc.save();
  doc.rotate(-30, { origin: [W / 2, H / 2] });
  doc.font('Bold').fontSize(64).fillColor(GRAIN).fillOpacity(0.08)
     .text(label, 0, H / 2 - 40, { width: W, align: 'center', lineBreak: false });
  doc.restore();
  doc.fillOpacity(1);
}

// Footer on every page, written after layout so "page x of y" is known.
function stampFooters(doc) {
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    const y = H - 34;
    doc.rect(M, y - 8, CW, 0.6).fill(RULE);
    const left = `${COMPANY.name}${COMPANY.tin ? '   |   TIN ' + COMPANY.tin : ''}`;
    text(doc, left, M, y, { size: 7, color: FAINT, width: 260 });
    text(doc, 'Computer-generated document', M + 260, y, { size: 7, color: FAINT, width: 140, align: 'center' });
    text(doc, `Page ${i - range.start + 1} of ${range.count}`, W - M - 100, y, { size: 7, color: FAINT, width: 100, align: 'right' });
  }
}

async function latestPrice() {
  const { rows: [pr] } = await db.query(`SELECT price_per_kg FROM pricing ORDER BY effective_date DESC LIMIT 1`);
  return parseFloat(pr?.price_per_kg || 85);
}

function buyerRows(sm) {
  return [
    ['Name', sm.sm_name || sm.name],
    ...(sm.branch ? [['Branch', sm.branch]] : []),
    ['TIN', sm.sm_tin || sm.tin || '—'],
    ['Contact', sm.contact_name],
    ['Address', sm.sm_address || sm.address],
    ['Phone', sm.sm_phone || sm.phone],
  ];
}

function copyLabel(raw, fallback = 'Original') {
  const v = String(raw || '').toLowerCase();
  if (v === 'copy' || v === 'duplicate') return 'Copy';
  return fallback === 'Original' ? 'Original' : fallback;
}

// ─────────────────────────────────────────────────────────────────
// 1. DELIVERY NOTE
// ─────────────────────────────────────────────────────────────────
router.get('/delivery-note/:deliveryId', async (req, res, next) => {
  try {
    const { rows } = await db.query(`
      SELECT d.*, s.name AS sm_name, s.branch, s.address AS sm_address,
             s.contact_name, s.phone AS sm_phone, s.tin AS sm_tin, s.code AS sm_code
      FROM deliveries d
      JOIN supermarkets s ON s.id = d.supermarket_id
      WHERE d.id = $1
    `, [req.params.deliveryId]);
    if (!rows.length) return res.status(404).json({ error: 'Delivery not found' });
    const d = rows[0];

    const priceKg = await latestPrice();
    const gross = parseFloat(d.qty_delivered) * priceKg;
    const tax = taxBreakdown(gross);
    const t = theme(String(req.query.bw || '') === '1');

    const doc = newDoc(`Delivery note ${d.fs_number}`);
    let y = header(doc, t, {
      titleEn: 'Delivery Note', titleAm: '', docNo: d.fs_number,
      date: d.delivery_date, copy: copyLabel(req.query.copy),
    });
    y = parties(doc, t, y, buyerRows(d), { buyerTitle: 'Deliver to' });
    y = refStrip(doc, t, y, [
      ['Delivery ref.', d.fs_number],
      ['Customer code', d.sm_code],
      ['Driver', d.driver || '—'],
      ['Terms', 'Consignment'],
    ]);

    y = sectionTitle(doc, t, y, 'Goods delivered');
    y = table(doc, t, y, [
      { h: 'No.', w: 34, a: 'center' },
      { h: 'Description', w: 211 },
      { h: 'Unit', w: 46, a: 'center' },
      { h: 'Quantity', w: 66, a: 'right' },
      { h: 'Unit price', w: 76, a: 'right' },
      { h: 'Amount', w: CW - 433, a: 'right' },
    ], [['1', `${PRODUCT} (1 KG bags)`, 'KG', qty(d.qty_delivered), money(priceKg), money(gross)]]);

    y = totals(doc, t, y, tax);
    y = notice(doc, t, y, [
      'Goods are supplied on consignment. Payment is due on submission of the sales report for this delivery.',
      'Please check quantity and packaging on receipt; any shortage or damage must be noted on this note before signing.',
      d.notes ? `Note: ${d.notes}` : null,
    ]);
    signatures(doc, t, y, ['Delivered by', 'Received by']);

    await finish(doc, res, `delivery-note-${d.fs_number}.pdf`);
  } catch (err) { next(err); }
});

// ─────────────────────────────────────────────────────────────────
// 2. SALES RECEIPT and 3. FISCAL RECEIPT ATTACHMENT
// ─────────────────────────────────────────────────────────────────
async function getSalesReceiptContext(deliveryId, q = {}) {
  const { rows } = await db.query(`
    SELECT d.*, s.name AS sm_name, s.branch, s.address AS sm_address, s.code AS sm_code,
           s.contact_name, s.phone AS sm_phone, s.tin AS sm_tin, s.outstanding
    FROM deliveries d
    JOIN supermarkets s ON s.id = d.supermarket_id
    WHERE d.id = $1
  `, [deliveryId]);
  if (!rows.length) return null;

  const d = rows[0];
  const priceKg = await latestPrice();
  const deliveredQty = parseFloat(d.qty_delivered || 0);
  const rawAdjust = parseFloat(q.adjust_kg || 0);
  const manualAdjustKg = Number.isFinite(rawAdjust) ? rawAdjust : 0;
  const soldQty = Math.max(0, deliveredQty + manualAdjustKg);

  let productLines = [];
  if (q.product_lines) {
    try {
      const parsed = JSON.parse(String(q.product_lines));
      if (Array.isArray(parsed)) {
        productLines = parsed
          .map((l) => ({ name: String(l?.name || '').trim(), qty: parseFloat(l?.qty || 0) }))
          .filter((l) => l.name && Number.isFinite(l.qty) && l.qty > 0);
      }
    } catch { productLines = []; }
  }
  if (!productLines.length) productLines = [{ name: PRODUCT, qty: soldQty }].filter((l) => l.qty > 0);

  const computed = productLines.reduce((s, l) => s + l.qty, 0);
  const effectiveSold = computed > 0 ? computed : soldQty;

  return {
    d,
    priceKg,
    deliveredQty,
    manualAdjustKg,
    soldQty: effectiveSold,
    remainingQty: Math.max(0, deliveredQty - effectiveSold),
    gross: effectiveSold * priceKg,
    outstanding: parseFloat(d.outstanding || 0),
    adjustNote: String(q.adjust_note || '').trim(),
    fsNo: String(q.fs_no || '').trim() || d.fs_number,
    mrc: String(q.mrc || '').trim() || COMPANY.mrc,
    docDate: parseDate(q.doc_date) || d.delivery_date,
    productLines,
    bw: ['1', 'true'].includes(String(q.bw || '').toLowerCase()),
    copy: copyLabel(q.copy),
  };
}

function drawSalesReceipt(doc, ctx, isAttachment) {
  const t = theme(ctx.bw);
  const { d } = ctx;
  const tax = taxBreakdown(ctx.gross);

  if (isAttachment) watermark(doc, 'ATTACHMENT');

  let y = header(doc, t, isAttachment
    ? { titleEn: 'Receipt Attachment', titleAm: '', docNo: `ATT-${ctx.fsNo}`, date: ctx.docDate, copy: 'Attachment' }
    : { titleEn: 'Sales Receipt', titleAm: '', docNo: `SR-${ctx.fsNo}`, date: ctx.docDate, copy: ctx.copy });

  y = parties(doc, t, y, buyerRows(d));
  y = refStrip(doc, t, y, [
    ['Fiscal receipt FS No.', ctx.fsNo],
    ['Sales register (MRC)', ctx.mrc || '—'],
    ['Delivery ref.', d.fs_number],
    ['Delivered on', gDate(d.delivery_date)],
  ]);

  y = sectionTitle(doc, t, y, 'Items sold');
  y = table(doc, t, y, [
    { h: 'No.', w: 34, a: 'center' },
    { h: 'Description', w: 211 },
    { h: 'Unit', w: 46, a: 'center' },
    { h: 'Quantity', w: 66, a: 'right' },
    { h: 'Unit price', w: 76, a: 'right' },
    { h: 'Amount', w: CW - 433, a: 'right' },
  ], ctx.productLines.map((l, i) => [String(i + 1), l.name, 'KG', qty(l.qty), money(ctx.priceKg), money(l.qty * ctx.priceKg)]));

  y = totals(doc, t, y, tax);

  // Consignment reconciliation — how the sold quantity was arrived at
  y = sectionTitle(doc, t, y, 'Consignment reconciliation');
  y = ensureSpace(doc, y, 46);
  const rec = [
    ['Delivered', `${qty(ctx.deliveredQty)} KG`],
    ['Adjustment', `${ctx.manualAdjustKg > 0 ? '+' : ''}${qty(ctx.manualAdjustKg)} KG`],
    ['Sold (invoiced)', `${qty(ctx.soldQty)} KG`],
    ['Remaining on shelf', `${qty(ctx.remainingQty)} KG`],
  ];
  const cw = CW / rec.length;
  rec.forEach(([label, value], i) => {
    const x = M + i * cw;
    doc.rect(x, y, cw - (i < rec.length - 1 ? 6 : 0), 34).lineWidth(0.6).strokeColor(RULE).stroke();
    text(doc, label, x + 9, y + 6, { size: 7, color: FAINT, width: cw - 18 });
    text(doc, value, x + 9, y + 17, { font: 'Bold', size: 9.5, width: cw - 18 });
  });
  y += 46;

  const vatLine = {
    inclusive: `Prices include VAT at ${qty(COMPANY.vatRate)}%.`,
    exclusive: `VAT at ${qty(COMPANY.vatRate)}% is added to the prices shown.`,
    exempt: 'This supply is exempt from VAT.',
    none: null,
  }[tax.mode];

  y = notice(doc, t, y, isAttachment ? [
    `This attachment details fiscal receipt FS No. ${ctx.fsNo}${ctx.mrc ? ` issued by sales register ${ctx.mrc}` : ''}. Keep it stapled to that receipt.`,
    'It is not a tax invoice on its own; the fiscal receipt is the tax document.',
    vatLine,
    ctx.adjustNote ? `Adjustment note: ${ctx.adjustNote}` : null,
  ] : [
    `Issued against fiscal receipt FS No. ${ctx.fsNo}. For tax purposes, the fiscal receipt from the sales register is the valid document.`,
    vatLine,
    tax.total >= 20000 ? 'Buyers required to withhold: 3% withholding applies to goods supplies above ETB 20,000 (Income Tax Amendment Proc. 1395/2025). Please send us the withholding receipt.' : null,
    ctx.adjustNote ? `Adjustment note: ${ctx.adjustNote}` : null,
    `Customer balance outstanding at time of printing: ${birr(ctx.outstanding)}.`,
  ]);

  signatures(doc, t, y, ['Prepared by', 'Approved by', 'Received by']);
}

for (const [route, isAttachment, prefix] of [
  ['/sales-receipt/:deliveryId', false, 'sales-receipt'],
  ['/sales-receipt-attachment/:deliveryId', true, 'sales-receipt-attachment'],
]) {
  router.get(route, async (req, res, next) => {
    try {
      const ctx = await getSalesReceiptContext(req.params.deliveryId, req.query);
      if (!ctx) return res.status(404).json({ error: 'Delivery not found' });
      const doc = newDoc(`${isAttachment ? 'Receipt attachment' : 'Sales receipt'} ${ctx.fsNo}`);
      drawSalesReceipt(doc, ctx, isAttachment);
      await finish(doc, res, `${prefix}-${ctx.d.fs_number}.pdf`);
    } catch (err) { next(err); }
  });
}

// ─────────────────────────────────────────────────────────────────
// 4. PRICE CHANGE LETTER — Ethiopian business-letter layout
// ─────────────────────────────────────────────────────────────────
router.post('/price-change-letter', async (req, res, next) => {
  try {
    const { new_price, old_price, effective_date, message_body, supermarket_ids, include_stamp } = req.body;
    const includeStamp = include_stamp !== false;
    if (!new_price || !effective_date)
      return res.status(400).json({ error: 'new_price and effective_date are required' });

    let smQ = `SELECT * FROM supermarkets WHERE status='Active' ORDER BY name`;
    let smP = [];
    if (supermarket_ids && supermarket_ids.length) {
      smQ = `SELECT * FROM supermarkets WHERE id=ANY($1) ORDER BY name`;
      smP = [supermarket_ids];
    }
    const { rows: sms } = await db.query(smQ, smP);

    let oldPrice;
    if (old_price !== undefined && old_price !== null && old_price !== '') oldPrice = parseFloat(old_price);
    else oldPrice = await latestPrice();
    const newPrice = parseFloat(new_price);
    const change = newPrice - oldPrice;
    const pct = oldPrice ? (change / oldPrice) * 100 : 0;

    const ref = 'PCL-' + Date.now();
    const today = new Date();
    const t = theme(false);
    const doc = newDoc(`Price adjustment notice ${ref}`);
    const LM = 60;
    const LW = W - LM * 2;

    sms.forEach((sm, idx) => {
      if (idx > 0) doc.addPage();

      // Letterhead
      doc.roundedRect(LM, 34, 38, 38, 6).fill(t.accent);
      text(doc, 'T', LM, 39, { font: 'Bold', size: 20, color: WHITE, width: 38, align: 'center' });
      text(doc, COMPANY.name, LM + 48, 34, { font: 'Bold', size: 13, width: 300 });
      text(doc, COMPANY.tagline, LM + 48, 52, { size: 7.5, color: MUTED, width: 300 });
      text(doc, [COMPANY.phone, COMPANY.address, COMPANY.tin ? 'TIN ' + COMPANY.tin : ''].filter(Boolean).join('   |   '),
        LM + 48, 63, { size: 7.5, color: MUTED, width: 340 });
      doc.rect(LM, 86, LW, 0.6).fill(RULE);
      doc.rect(LM, 85, 96, 2.4).fill(t.accent);
      doc.rect(LM + 96, 85, 24, 2.4).fill(t.highlight);

      // Ethiopian convention: reference and date top-right, in both calendars
      const rx = W - LM - 210;
      text(doc, `Ref.: ${ref}-${String(idx + 1).padStart(2, '0')}`, rx, 98, { size: 8.5, width: 210, align: 'right' });
      text(doc, `Date: ${gDate(today)}`, rx, 111, { size: 8.5, width: 210, align: 'right' });
      text(doc, eDate(today), rx, 124, { size: 8.5, color: MUTED, width: 210, align: 'right' });

      let y = 146;
      text(doc, 'To', LM, y, { size: 7.5, color: FAINT }); y += 11;
      text(doc, sm.name, LM, y, { font: 'Bold', size: 10.5, width: LW }); y += 15;
      [sm.branch, sm.address, sm.contact_name ? 'Attn: ' + sm.contact_name : null, sm.tin ? 'TIN ' + sm.tin : null]
        .filter(Boolean).forEach((line) => { text(doc, line, LM, y, { size: 9, color: MUTED, width: LW }); y += 13; });
      y += 14;

      text(doc, 'Subject:', LM, y, { size: 9, color: MUTED });
      text(doc, 'Notice of price adjustment', LM + 78, y - 0.5, { font: 'Bold', size: 10.5, color: t.accent, width: LW - 80 });
      y += 26;

      const salutation = `Dear ${sm.contact_name || 'valued partner'},`;
      doc.font(fontFor(salutation)).fontSize(10).fillColor(INK)
         .text(salutation, LM, y, { width: LW });
      y = doc.y + 10;

      const body = message_body ||
        `We would like to inform you that ${COMPANY.name} will revise the selling price of our parboiled brown rice, effective ${gDate(effective_date)} (${eDate(effective_date)}).\n\nThis adjustment reflects recent changes in production and logistics costs. We remain committed to the quality of our product and to our partnership with your business.\n\nThank you for your continued trust. Please contact us with any questions.`;
      doc.font(fontFor(body)).fontSize(10).fillColor(INK).text(body, LM, y, { width: LW, align: 'justify', lineGap: 2.5 });
      y = doc.y + 18;
      y = ensureSpace(doc, y, 110);

      // Price summary — three figures side by side
      const boxes = [
        ['Previous price per KG', birr(oldPrice), INK],
        ['New price per KG', birr(newPrice), t.accent],
        ['Change', `${change >= 0 ? '+' : '−'}${money(Math.abs(change))} (${change >= 0 ? '+' : '−'}${Math.abs(pct).toFixed(1)}%)`, MUTED],
      ];
      const bw = (LW - 16) / 3;
      boxes.forEach(([label, value, color], i) => {
        const x = LM + i * (bw + 8);
        doc.roundedRect(x, y, bw, 46, 4).fill(i === 1 ? '#F7ECEC' : WASH);
        text(doc, label, x + 10, y + 8, { size: 7.5, color: FAINT, width: bw - 20 });
        text(doc, value, x + 10, y + 21, { font: 'Bold', size: i === 1 ? 12.5 : 10.5, color, width: bw - 20 });
      });
      y += 54;
      text(doc, `Effective from ${gDate(effective_date)}  (${eDate(effective_date)}).${COMPANY.vatMode === 'inclusive' ? ` Prices include VAT at ${qty(COMPANY.vatRate)}%.` : ''}`,
        LM, y, { size: 8, color: MUTED, width: LW });
      y += 28;

      y = ensureSpace(doc, y, 110);
      text(doc, 'Sincerely,', LM, y, { size: 10 });
      const sigY = y + 50;
      if (includeStamp && fs.existsSync(STAMP_PATH)) {
        try { doc.image(STAMP_PATH, W - LM - 150, sigY - 70, { fit: [150, 150] }); } catch { /* optional */ }
      }
      doc.rect(LM, sigY, 170, 0.6).fill(MUTED);
      text(doc, COMPANY.name, LM, sigY + 6, { font: 'Bold', size: 9.5, width: 260 });
      text(doc, 'Authorized signatory', LM, sigY + 20, { size: 8, color: MUTED, width: 260 });
    });

    await db.query(
      `INSERT INTO price_letters (ref, new_price, effective_date, message_body, sent_to)
       VALUES ($1,$2,$3,$4,$5)`,
      [ref, newPrice, effective_date, message_body || '', sms.map((s) => s.name)]
    );

    await finish(doc, res, `price-change-letter-${ref}.pdf`);
  } catch (err) { next(err); }
});

// ─────────────────────────────────────────────────────────────────
// 5. DELIVERY ORDER — two half-page copies with a cut line
// ─────────────────────────────────────────────────────────────────
router.post('/delivery-order', async (req, res, next) => {
  try {
    const { supermarket_id, qty: orderQty, delivery_date, driver, notes } = req.body;
    if (!supermarket_id || !orderQty)
      return res.status(400).json({ error: 'supermarket_id and qty required' });

    const { rows: [sm] } = await db.query(`SELECT * FROM supermarkets WHERE id=$1`, [supermarket_id]);
    if (!sm) return res.status(404).json({ error: 'Supermarket not found' });

    const priceKg = await latestPrice();
    const totalVal = parseFloat(orderQty) * priceKg;
    const ref = 'DO-' + Date.now();
    const issued = new Date();
    const t = theme(false);
    const doc = newDoc(`Delivery order ${ref}`);
    const cutY = H / 2;

    function half(top, copy) {
      const bottom = top + cutY - 64;
      // Mini letterhead
      doc.roundedRect(M, top, 28, 28, 5).fill(t.accent);
      text(doc, 'T', M, top + 3, { font: 'Bold', size: 15, color: WHITE, width: 28, align: 'center' });
      text(doc, COMPANY.name, M + 38, top + 1, { font: 'Bold', size: 11, width: 280 });
      text(doc, [COMPANY.phone, COMPANY.tin ? 'TIN ' + COMPANY.tin : ''].filter(Boolean).join('   |   '), M + 38, top + 16, { size: 7.5, color: MUTED, width: 280 });
      text(doc, 'Delivery Order', W - M - 200, top - 1, { font: 'Bold', size: 14, color: t.accent, width: 200, align: 'right' });
      text(doc, copy, W - M - 240, top + 18, { size: 8, color: MUTED, width: 240, align: 'right' });

      let y = top + 40;
      doc.rect(M, y, CW, 0.6).fill(RULE);
      doc.rect(M, y - 1, 72, 2.4).fill(t.accent);
      y += 10;

      const meta = [
        ['Order no.', ref], ['Issued', gDate(issued)], ['Delivery date', gDate(delivery_date || issued)],
        ['Delivery date (E.C.)', eDate(delivery_date || issued)],
      ];
      const mw = CW / meta.length;
      meta.forEach(([l, v], i) => {
        text(doc, l, M + i * mw, y, { size: 7, color: FAINT, width: mw - 8 });
        text(doc, v, M + i * mw, y + 10, { font: 'Bold', size: 8.5, width: mw - 8 });
      });
      y += 32;

      const rows = [
        ['Deliver to', sm.name + (sm.branch ? ` — ${sm.branch}` : '')],
        ['Address', sm.address],
        ['Contact', [sm.contact_name, sm.phone].filter(Boolean).join(', ')],
        ['Customer TIN', sm.tin],
        ['Driver', driver || 'To be assigned'],
      ];
      rows.forEach(([l, v], i) => {
        text(doc, l, M, y + i * 13, { size: 7.5, color: FAINT, width: 80 });
        text(doc, v, M + 84, y + i * 13, { size: 8.5, width: CW - 84, ellipsis: true });
      });
      y += rows.length * 13 + 8;

      y = table(doc, t, y, [
        { h: 'Description', w: 245 },
        { h: 'Quantity (KG)', w: 90, a: 'right' },
        { h: 'Price / KG', w: 80, a: 'right' },
        { h: 'Est. value (ETB)', w: CW - 415, a: 'right' },
      ], [[`${PRODUCT} (1 KG bags)`, qty(orderQty), money(priceKg), money(totalVal)]]);

      if (notes) text(doc, 'Note: ' + notes, M, y - 4, { size: 7.5, color: MUTED, width: CW, ellipsis: true });

      const sy = bottom - 40;
      const sw = (CW - 20) / 2;
      [['Released by', M], ['Received by', M + sw + 20]].forEach(([label, x]) => {
        text(doc, label, x, sy, { font: 'Bold', size: 7.5, color: t.deep, width: sw });
        doc.rect(x, sy + 26, sw, 0.6).fill(MUTED);
        text(doc, 'Name, signature and date', x, sy + 30, { size: 7, color: FAINT, width: sw });
      });
    }

    half(30, 'Warehouse copy');
    // Cut line
    doc.save();
    doc.moveTo(M, cutY).lineTo(W - M, cutY).dash(3, { space: 3 }).lineWidth(0.6).strokeColor(FAINT).stroke();
    doc.restore();
    text(doc, 'Cut here', W - M - 60, cutY + 3, { size: 6.5, color: FAINT, width: 60, align: 'right' });
    half(cutY + 18, 'Outlet copy');

    await finish(doc, res, `delivery-order-${ref}.pdf`);
  } catch (err) { next(err); }
});

module.exports = router;
