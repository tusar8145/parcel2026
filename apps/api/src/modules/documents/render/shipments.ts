import { compactHeader, footers, header, keyValues, MARGIN, pill, table, totals, type Brand, type DocMeta } from "../pdf/layout";
import { addressText } from "../../../common/address";
import { A4, COLOR, fmtAmount, fmtDate, fmtDateTime, MM, PdfWriter, taka } from "../pdf/writer";
import type { LabelData } from "./labels";

/** A parcel as printed on delivery invoices and shipment lists. */
export interface ShipmentDoc extends LabelData {
  status: string;
  statusLabel: string;
  line: "ecommerce" | "document" | "customer";
  rider: string | null;
  deliveredAt: Date | null;
  /** First arrival at a hub; the creation time while the parcel has not reached one. */
  hubReceivedAt: Date;
  packaging: string | null;
  contents: string | null;
  declaredValue: number | null;
  /** Price lines frozen at booking (or base / weight / service / COD fee / discount). */
  chargeLines: { label: string; amount: number }[];
  /** The parcel's package charges nothing: no charge lines, totals or VAT are printed. */
  chargesOff?: boolean;
  total: number;
  vat: number;
  taxable: number;
  /** "COD to collect on delivery", "Billed on INV-… (Paid)"… */
  payment: string;
  deliveryCharge: string;
}

export type InvoiceLayout = "a4" | "a4-4" | "a4-8" | "pos";

/** Banking & Financial consignments carry no COD, weight or product type; e-commerce and customer parcels do. */
const isDoc = (s: ShipmentDoc) => s.line === "document";

/**
 * A caption followed by a dotted line to fill in by hand, ending at x + w. The caption looks like the print's other
 * field captions ("DOCUMENT TYPE": small, bold, grey) at labelSize; the line sits where text of `size` would end.
 */
export function fillIn(pdf: PdfWriter, label: string, x: number, y: number, w: number, size: number, labelSize = size) {
  pdf.text(label, x, y + (size - labelSize), { size: labelSize, bold: true, color: COLOR.faint, width: w, maxLines: 1 });
  const lw = Math.min(pdf.measureWidth(label, labelSize, true) + 4, w - 10);
  pdf.line(x + lw, y + size, x + w, y + size, { color: COLOR.muted, width: 0.7, dash: 1.5 });
}

/**
 * The receiver's details, written by hand at the door, on two lines with room to write between them:
 *   Received by (Name): ................  Signature: .........
 *   Relation: ........  Date: ........
 * `label` is the caption size (the print's "DOCUMENT TYPE" captions). Returns the height used.
 */
export function receivedBy(pdf: PdfWriter, x: number, y: number, w: number, size: number, opts: { signature?: boolean; row?: number; label?: number } = {}) {
  const row = opts.row ?? size * 3.2;
  const ls = opts.label ?? size;
  const gap = 8;
  if (opts.signature) {
    fillIn(pdf, "Received by (Name):", x, y, w * 0.62 - gap, size, ls);
    fillIn(pdf, "Signature:", x + w * 0.62, y, w * 0.38, size, ls);
  } else fillIn(pdf, "Received by (Name):", x, y, w, size, ls);
  // Second line: Relation and Date, each with the same room to write after its label.
  const cy = y + row;
  const labels = ["Relation:", "Date:"];
  const lws = labels.map(l => pdf.measureWidth(l, ls, true) + 4);
  const blank = Math.max(10, (w - gap - lws.reduce((a, b) => a + b, 0)) / 2);
  let cx = x;
  labels.forEach((l, i) => {
    const cw = i === labels.length - 1 ? x + w - cx : lws[i] + blank;
    fillIn(pdf, l, cx, cy, cw, size, ls);
    cx += cw + gap;
  });
  return row * 2;
}

const KIND: Record<ShipmentDoc["line"], string> = {
  ecommerce: "E-commerce parcel invoice",
  document: "Secure document consignment",
  customer: "Customer parcel invoice",
};

/** One delivery invoice on a full A4 page. */
function fullInvoice(pdf: PdfWriter, brand: Brand, s: ShipmentDoc, meta: DocMeta) {
  pdf.addPage();
  const m: DocMeta = { ...meta, title: KIND[s.line], number: `Shipment ${s.trackingId}`, date: s.bookedAt, subtitle: `${s.service} · ${s.deliveryMode}` };
  let y = header(pdf, brand, m);
  const x = MARGIN;
  const w = pdf.width - MARGIN * 2;

  // Barcode strip
  pdf.barcode(s.trackingId, x, y, 230, 40);
  pdf.text(s.trackingId, x, y + 42, { size: 11, bold: true, width: 230, align: "center" });
  pdf.qr(s.trackingUrl, x + w - 64, y - 4, 64);
  pdf.text("Scan to track", x + w - 64, y + 58, { size: 6.5, color: COLOR.muted, width: 64, align: "center" });
  const cod = s.codAmount > 0;
  const bx = x + 250;
  const bw = w - 250 - 76;
  if (isDoc(s)) {
    // Banking & Financial: never COD; the box shows the service instead.
    pdf.box(bx, y, bw, 52, { stroke: COLOR.ink, radius: 4, width: 1 });
    pdf.text("SERVICE", bx, y + 8, { size: 7.5, bold: true, color: COLOR.muted, width: bw, align: "center" });
    pdf.text(s.service, bx, y + 21, { size: 15, bold: true, width: bw, align: "center", maxLines: 1 });
  } else {
    pdf.box(bx, y, bw, 52, cod ? { fill: COLOR.dark, radius: 4 } : { stroke: COLOR.ink, radius: 4, width: 1 });
    pdf.text(cod ? "CASH TO COLLECT FROM RECIPIENT" : "NO CASH TO COLLECT", bx, y + 8, { size: 7.5, bold: true, color: cod ? "#fff" : COLOR.muted, width: bw, align: "center" });
    pdf.text(cod ? taka(s.codAmount) : "PREPAID", bx, y + 21, { size: 18, bold: true, color: cod ? "#fff" : COLOR.ink, width: bw, align: "center" });
  }
  y += 72;

  if (s.incomplete) {
    pdf.box(x, y, w, 20, { fill: COLOR.danger, radius: 3 });
    pdf.text(`DETAILS PENDING · ${s.missingLabels.join(", ") || "details to be completed"} · delivery waits until completed`, x, y + 5, { size: 8.5, bold: true, color: "#fff", width: w, align: "center", maxLines: 1 });
    y += 28;
  }
  if (s.line === "document") {
    pdf.box(x, y, w, 18, { fill: "#fff7dd", stroke: "#f0d47b", radius: 3 });
    pdf.text("CONFIDENTIAL DOCUMENT · AUTHORISED RECIPIENT ONLY · SIGNATURE REQUIRED", x, y + 4, { size: 8, bold: true, width: w, align: "center" });
    y += 26;
  }

  // Parties
  const half = (w - 16) / 2;
  const party = (title: string, lines: string[], px: number) => {
    let py = y;
    pdf.text(title, px, py, { size: 7, bold: true, color: COLOR.faint });
    py += 11;
    lines.filter(Boolean).forEach((t, i) => (py += pdf.text(t, px, py, { size: i === 0 ? 10 : 8.5, bold: i === 0, width: half, maxLines: 3 })));
    return py;
  };
  const fromEnd = party("FROM (SENDER / MERCHANT)", [`${s.merchant}${s.merchantCode ? ` (${s.merchantCode})` : ""}`, s.sender.phone, s.intake === "DROP_OFF" ? `Dropped off at ${s.originHub?.name ?? "hub"}` : s.originHub ? `Origin hub: ${s.originHub.name}` : ""], x);
  const toEnd = party(
    "DELIVER TO",
    [
      s.recipient.name ?? "Recipient pending",
      s.recipient.phone ?? "Phone pending",
      addressText(s.address.street, s.address.area, s.address.zone, s.address.district) || "Address pending",
      s.destHub ? `Destination hub: ${s.destHub.name}` : "",
    ],
    x + half + 16,
  );
  y = Math.max(fromEnd, toEnd) + 10;
  pdf.line(x, y, x + w, y);
  y += 8;

  // Shipment details
  const hubReceived = fmtDateTime(s.hubReceivedAt);
  y = keyValues(
    pdf,
    isDoc(s)
      ? [
          ["Service", s.service],
          ["Priority", s.priority ?? "—"],
          ["Delivery", s.deliveryMode],
          ["Document type", s.product ?? s.contents ?? "—"],
          ["Reference", s.orderRef ?? "—"],
          ["Booked", fmtDateTime(s.bookedAt)],
          ["Received at hub", hubReceived],
          ["Delivered", s.deliveredAt ? fmtDateTime(s.deliveredAt) : "—"],
          ["Rider", s.rider ?? "—"],
          ["CN", s.cn ?? "—"],
          ["Batch", s.batch ?? "—"],
        ]
      : [
          ["Service", s.service],
          ["Priority", s.priority ?? "—"],
          ["Delivery", s.deliveryMode],
          ["Product type", s.productType],
          ["Product", s.product ?? s.contents ?? "—"],
          ["Weight", `${s.weightKg} kg`],
          ["Order ref", s.orderRef ?? "—"],
          ["Booked", fmtDateTime(s.bookedAt)],
          ["Received at hub", hubReceived],
          ["Delivered", s.deliveredAt ? fmtDateTime(s.deliveredAt) : "—"],
          ["Rider", s.rider ?? "—"],
          ["CN", s.cn ?? "—"],
          ["Declared value", s.declaredValue != null ? taka(s.declaredValue) : "—"],
          ["Packaging", s.packaging ?? "—"],
          ["Batch", s.batch ?? "—"],
        ],
    x,
    y,
    w,
    4,
  );
  y += 4;

  // Charges with VAT (left out when Invoice settings › "Show delivery charge on invoice" is off)
  const charge = brand.showDeliveryCharge !== false && !s.chargesOff;
  const newPage = () => compactHeader(pdf, brand, m);
  if (charge) y = table(pdf, {
    y,
    newPage,
    columns: [
      { header: "#", width: 0.5 },
      { header: "Description", width: 6 },
      { header: "Amount (৳)", width: 2, align: "right" },
    ],
    rows: s.chargeLines.map((l, i) => [String(i + 1), l.label, fmtAmount(l.amount)]),
    empty: "No charges",
  });
  if (charge) y += 6;
  // VAT lines only while VAT is on (finance settings); otherwise the charge is simply the charge.
  const vat = charge && brand.vatRate > 0;
  y = totals(
    pdf,
    [
      ...(!charge ? [] : vat
        ? [
            { label: "Taxable value", value: fmtAmount(s.taxable) },
            { label: `VAT ${brand.vatRate}% (included)`, value: fmtAmount(s.vat) },
            { label: "Delivery charge incl. VAT", value: `৳ ${fmtAmount(s.total)}`, strong: true },
          ]
        : [{ label: "Delivery charge", value: `৳ ${fmtAmount(s.total)}`, strong: true }]),
      ...(isDoc(s) ? [] : [{ label: "COD to collect", value: `৳ ${fmtAmount(s.codAmount)}` }]),
    ],
    y,
  );
  y += 10;
  pill(pdf, s.payment, x, y, cod ? COLOR.ink : COLOR.ok);
  if (charge) pdf.text(s.deliveryCharge, x, y + 20, { size: 8, color: COLOR.muted, width: w * 0.6 });
  if (vat) pdf.text(brand.bin ? `Seller BIN ${brand.bin}. Prices include VAT at ${brand.vatRate}%.` : `Prices include VAT at ${brand.vatRate}%.`, x, y + 32, { size: 7.5, color: COLOR.faint, width: w * 0.6 });
  if (s.instructions) pdf.text(`Instructions: ${s.instructions}`, x, y + 44, { size: 8, width: w * 0.6, maxLines: 3 });
  // At the door: who received it (by hand), and the rider's signature.
  const sy = Math.min(Math.max(y + 70, 0), pdf.height - 150);
  pdf.text("RECEIVED BY", x, sy, { size: 7, bold: true, color: COLOR.faint });
  receivedBy(pdf, x, sy + 12, w * 0.6, 8.5, { signature: true, label: 6.5 });
  const rx = x + w * 0.68;
  const rw = w - w * 0.68;
  pdf.line(rx, sy + 70, rx + rw, sy + 70, { color: COLOR.muted, width: 0.8 });
  pdf.text("Delivered by (rider)", rx, sy + 74, { size: 7.5, color: COLOR.muted, width: rw });
  pdf.text("Date & time:", rx, sy + 86, { size: 7, color: COLOR.faint, width: rw });
}

/** Shipment details by line (no status: it changes after printing). */
const detailItems = (s: ShipmentDoc): [string, string][] =>
  isDoc(s)
    ? [
        ["Service", s.service],
        ["Priority", s.priority ?? "—"],
        ["Delivery", s.deliveryMode],
        ["Document type", s.product ?? s.contents ?? "—"],
        ["Reference", s.orderRef ?? "—"],
        ["Booked", fmtDateTime(s.bookedAt)],
        ["Received at hub", fmtDateTime(s.hubReceivedAt)],
      ]
    : [
        ["Service", s.service],
        ["Priority", s.priority ?? "—"],
        ["Delivery", s.deliveryMode],
        ["Product type", s.productType],
        ["Product", s.product ?? s.contents ?? "—"],
        ["Weight", `${s.weightKg} kg`],
        ["Order ref", s.orderRef ?? "—"],
        ["Booked", fmtDateTime(s.bookedAt)],
        ["Received at hub", fmtDateTime(s.hubReceivedAt)],
      ];

/**
 * 4 per A4 page: a half-size invoice. Barcode with the COD (or service) box, sender and recipient with phones and
 * hubs, the shipment details, the price lines and totals, the "Received by" lines and the tracking QR.
 */
function quarterInvoice(pdf: PdfWriter, brand: Brand, s: ShipmentDoc, x: number, y: number, w: number, h: number) {
  const charge = brand.showDeliveryCharge !== false && !s.chargesOff;
  const pad = 10;
  const ix = x + pad;
  const iw = w - pad * 2;
  const bottom = y + h - pad;
  pdf.box(x, y, w, h, { stroke: "#aeb7c2", width: 0.8, radius: 3 });
  let cy = y + pad;
  pdf.brandMark(brand, ix, cy - 2, 16, { maxW: iw * 0.45, textSize: 10 });
  pdf.text(KIND[s.line].toUpperCase(), ix + iw * 0.45, cy + 1, { size: 6.5, bold: true, width: iw * 0.55, align: "right", maxLines: 2 });
  cy += 20;
  pdf.line(ix, cy, ix + iw, cy, { color: "#d5dbe2", width: 0.6 });
  cy += 6;

  // Barcode on the left, the COD / service box on the right.
  const bw = iw * 0.6;
  const kx = ix + bw + 8;
  const kw = iw - bw - 8;
  pdf.barcode(s.trackingId, ix, cy, bw, 30);
  pdf.text(s.trackingId, ix, cy + 32, { size: 9.5, bold: true, width: bw, align: "center" });
  const cod = s.codAmount > 0;
  if (isDoc(s)) {
    pdf.box(kx, cy, kw, 42, { stroke: COLOR.ink, radius: 3, width: 0.8 });
    pdf.text("SERVICE", kx, cy + 6, { size: 5.8, bold: true, color: COLOR.muted, width: kw, align: "center" });
    pdf.text(s.service, kx + 3, cy + 17, { size: 10, bold: true, width: kw - 6, align: "center", maxLines: 1 });
  } else {
    pdf.box(kx, cy, kw, 42, cod ? { fill: COLOR.dark, radius: 3 } : { stroke: COLOR.ink, radius: 3, width: 0.8 });
    pdf.text(cod ? "CASH TO COLLECT" : "NO CASH TO COLLECT", kx, cy + 6, { size: 5.8, bold: true, color: cod ? "#fff" : COLOR.muted, width: kw, align: "center" });
    pdf.text(cod ? taka(s.codAmount) : "PREPAID", kx, cy + 16, { size: 13, bold: true, color: cod ? "#fff" : COLOR.ink, width: kw, align: "center", maxLines: 1 });
  }
  cy += 48;
  if (s.incomplete) {
    pdf.box(ix, cy, iw, 12, { fill: COLOR.danger, radius: 2 });
    pdf.text(`DETAILS PENDING · ${s.missingLabels.join(", ") || "to be completed"}`, ix, cy + 2, { size: 6.5, bold: true, color: "#fff", width: iw, align: "center", maxLines: 1 });
    cy += 16;
  } else if (isDoc(s)) {
    pdf.box(ix, cy, iw, 12, { fill: "#fff7dd", stroke: "#f0d47b", radius: 2 });
    pdf.text("CONFIDENTIAL · AUTHORISED RECIPIENT ONLY · SIGN ON DELIVERY", ix, cy + 2.5, { size: 6, bold: true, width: iw, align: "center", maxLines: 1 });
    cy += 16;
  }

  // Sender and recipient.
  const half = iw / 2 - 4;
  const tx = ix + half + 8;
  pdf.text("FROM", ix, cy, { size: 5.5, bold: true, color: COLOR.faint });
  pdf.text("DELIVER TO", tx, cy, { size: 5.5, bold: true, color: COLOR.faint });
  cy += 7;
  let fy = cy;
  fy += pdf.text(`${s.merchant}${s.merchantCode ? ` (${s.merchantCode})` : ""}`, ix, fy, { size: 7.8, bold: true, width: half, maxLines: 4 });
  if (s.sender.phone) fy += pdf.text(s.sender.phone, ix, fy, { size: 7, width: half, maxLines: 1 });
  const origin = s.intake === "DROP_OFF" ? `Dropped off at ${s.originHub?.name ?? "hub"}` : s.originHub ? `Origin hub: ${s.originHub.name}` : "";
  if (origin) fy += pdf.text(origin, ix, fy, { size: 6.5, color: COLOR.muted, width: half, maxLines: 2 });
  let ty = cy;
  ty += pdf.text(s.recipient.name ?? "Recipient pending", tx, ty, { size: 7.8, bold: true, width: half, maxLines: 1 });
  ty += pdf.text(s.recipient.phone ?? "Phone pending", tx, ty, { size: 7.5, bold: true, width: half, maxLines: 1 });
  ty += pdf.text(addressText(s.address.street, s.address.area, s.address.zone, s.address.district) || "Address pending", tx, ty, { size: 8, color: COLOR.ink, width: half, maxLines: 3 });
  if (s.destHub) ty += pdf.text(`Destination hub: ${s.destHub.name}`, tx, ty, { size: 6.5, color: COLOR.muted, width: half, maxLines: 1 });
  cy = Math.max(fy, ty) + 5;
  pdf.line(ix, cy, ix + iw, cy, { color: "#d5dbe2", width: 0.6 });
  cy += 5;

  // Shipment details, two columns of label: value.
  const items = detailItems(s);
  const colW = iw / 2;
  for (let i = 0; i < items.length; i += 2) {
    let rowH = 0;
    items.slice(i, i + 2).forEach(([k, v], j) => {
      const gx = ix + j * colW;
      const kh = pdf.text(`${k}:`, gx, cy, { size: 6.3, color: COLOR.muted, width: colW * 0.36 - 2, maxLines: 2 });
      rowH = Math.max(rowH, kh, pdf.text(v, gx + colW * 0.36, cy, { size: 6.6, bold: true, width: colW * 0.64 - 3, maxLines: 5 }));
    });
    cy += Math.max(rowH, 9) + 2;
  }
  cy += 3;

  // The bottom: "Received by" lines across the whole slip (room to write), the QR just above them on the right.
  const qr = 48;
  const rrow = 21;
  const rTop = bottom - 6 - rrow * 2;
  const qrY = rTop - 24 - qr; // "Scan to track" well clear of the "Received by" line
  const priceEnd = qrY - 4;
  // Price lines and totals while there is room.
  if (charge) {
    pdf.line(ix, cy, ix + iw, cy, { color: "#d5dbe2", width: 0.6 });
    cy += 4;
    const totalRows = isDoc(s) ? 1 : 2;
    for (const l of s.chargeLines) {
      if (cy + 9 + totalRows * 12 > priceEnd) break;
      pdf.text(l.label, ix, cy, { size: 6.5, color: COLOR.muted, width: iw * 0.72, maxLines: 1 });
      pdf.text(fmtAmount(l.amount), ix + iw * 0.72, cy, { size: 6.5, width: iw * 0.28, align: "right" });
      cy += 9;
    }
    if (cy + 11 <= priceEnd) {
      pdf.box(ix, cy, iw, 11, { fill: COLOR.soft });
      pdf.text(brand.vatRate > 0 ? `Delivery charge incl. VAT ${brand.vatRate}%` : "Delivery charge", ix + 3, cy + 2, { size: 7, bold: true, width: iw * 0.7 });
      pdf.text(taka(s.total), ix + iw * 0.7, cy + 2, { size: 7, bold: true, width: iw * 0.3 - 3, align: "right" });
      cy += 12;
    }
  }
  if (!isDoc(s) && cy + 11 <= priceEnd) {
    pdf.text("COD to collect", ix + 3, cy + 1, { size: 7, bold: true, width: iw * 0.7 });
    pdf.text(taka(s.codAmount), ix + iw * 0.7, cy + 1, { size: 7, bold: true, width: iw * 0.3 - 3, align: "right" });
    cy += 11;
  }
  receivedBy(pdf, ix, rTop, iw, 7.5, { signature: true, row: rrow, label: 6 });
  pdf.qr(s.trackingUrl, ix + iw - qr, qrY, qr);
  pdf.text("Scan to track", ix + iw - qr - 10, qrY + qr + 1, { size: 5.5, color: COLOR.muted, width: qr + 20, align: "center" });
}

/** 8 per A4 page: a compact slip in a grid cell (the dense layout). */
function cellInvoice(pdf: PdfWriter, brand: Brand, s: ShipmentDoc, x: number, y: number, w: number, h: number, dense: boolean) {
  const charge = brand.showDeliveryCharge !== false && !s.chargesOff;
  const pad = dense ? 6 : 9;
  const ix = x + pad;
  const iw = w - pad * 2;
  pdf.box(x, y, w, h, { stroke: "#aeb7c2", width: 0.8, radius: 3 });
  let cy = y + pad;
  pdf.brandMark(brand, ix, cy - 2, dense ? 13 : 16, { maxW: iw * 0.45, textSize: dense ? 8 : 10 });
  pdf.text(KIND[s.line].toUpperCase(), ix + iw * 0.45, cy + 1, { size: dense ? 5.5 : 6.5, bold: true, width: iw * 0.55, align: "right", maxLines: 2 });
  cy += dense ? 16 : 22;
  pdf.barcode(s.trackingId, ix, cy, iw, dense ? 20 : 34);
  cy += dense ? 21 : 36;
  pdf.text(s.trackingId, ix, cy, { size: dense ? 8.5 : 10.5, bold: true, width: iw, align: "center" });
  cy += dense ? 12 : 15;
  const fs = dense ? 6.8 : 8;
  const half = iw / 2 - 3;
  pdf.text("FROM", ix, cy, { size: 5.5, bold: true, color: COLOR.faint });
  pdf.text("TO", ix + half + 6, cy, { size: 5.5, bold: true, color: COLOR.faint });
  cy += 7;
  const a = pdf.text(`${s.merchant}${s.merchantCode ? ` (${s.merchantCode})` : ""}`, ix, cy, { size: fs, bold: true, width: half, maxLines: 3 });
  const b = pdf.text(`${s.recipient.name ?? "Recipient pending"} · ${s.recipient.phone ?? "phone pending"}`, ix + half + 6, cy, { size: fs, bold: true, width: half, maxLines: 2 });
  cy += Math.max(a, b);
  cy += pdf.text(addressText(s.address.street, s.address.area, s.address.zone, s.address.district) || "Address pending", ix + half + 6, cy, { size: dense ? 7.5 : 8.5, width: half, maxLines: dense ? 2 : 3, color: COLOR.ink });
  cy += 4;
  const hubReceived = fmtDate(s.hubReceivedAt);
  const grid: [string, string][] = [
    ["Service", s.service],
    ["Priority", s.priority ?? "—"],
    ...((isDoc(s)
      ? [["Document type", s.product ?? "—"]]
      : [
          ["Product", s.product ?? "—"],
          ["Product type", s.productType],
          ["Weight", `${s.weightKg} kg`],
          ["COD", s.codAmount > 0 ? taka(s.codAmount) : "Prepaid"],
        ]) as [string, string][]),
    ...((charge ? [["Charge", taka(s.total)]] : []) as [string, string][]),
    ["Received at hub", hubReceived],
    ...(dense ? [] : ((charge && brand.vatRate > 0 ? [["VAT incl.", taka(s.vat)]] : []) as [string, string][])),
  ];
  const cols = dense ? 4 : 3;
  const cw = iw / cols;
  for (let i = 0; i < grid.length; i += cols) {
    let rowH = 0;
    grid.slice(i, i + cols).forEach(([k, v], j) => {
      const gx = ix + j * cw;
      pdf.text(k.toUpperCase(), gx, cy, { size: 5.3, bold: true, color: COLOR.faint, width: cw - 3, maxLines: 1 });
      rowH = Math.max(rowH, pdf.text(v, gx, cy + 6.5, { size: dense ? 7 : 8, bold: true, width: cw - 3, maxLines: 4 }));
    });
    cy += 6.5 + Math.max(rowH, dense ? 8 : 9) + (dense ? 2 : 4);
  }
  if (s.incomplete && !dense && cy + 12 < y + h) {
    pdf.box(ix, cy, iw, 11, { fill: COLOR.danger, radius: 2 });
    pdf.text("DETAILS PENDING", ix, cy + 1.5, { size: 6.5, bold: true, color: "#fff", width: iw, align: "center" });
    cy += 14;
  }
  // "Received by" lines, filled in by hand at the door, just above the footer.
  // Always printed: on 8 per page it moves up under the details when they run long.
  const rsize = dense ? 7 : 8;
  const rrow = dense ? 17 : rsize * 3.2;
  const rh = rrow * 2;
  const rTop = dense ? Math.max(cy + 2, y + h - pad - 10 - rh) : y + h - pad - 58 - rh;
  const roomForReceiver = dense || cy + 2 <= rTop;
  if (roomForReceiver) receivedBy(pdf, ix, rTop, iw, rsize, { row: rrow, label: dense ? 5.3 : 6 });
  if (!dense) {
    // Price lines while there is room above the QR code.
    const room = roomForReceiver ? rTop - 4 : y + h - pad - 58;
    for (const l of charge ? s.chargeLines : []) {
      if (cy + 10 > room) break;
      pdf.text(l.label, ix, cy, { size: 6.8, color: COLOR.muted, width: iw * 0.7, maxLines: 1 });
      pdf.text(fmtAmount(l.amount), ix + iw * 0.7, cy, { size: 6.8, width: iw * 0.3, align: "right" });
      cy += 9.5;
    }
    const qr = 46;
    if (cy + qr < y + h - pad) {
      pdf.qr(s.trackingUrl, ix + iw - qr, y + h - pad - qr, qr);
      pdf.text(`Booked ${fmtDate(s.bookedAt)}${s.orderRef ? ` · ref ${s.orderRef}` : ""}`, ix, y + h - pad - 10, { size: 6.3, color: COLOR.muted, width: iw - qr - 6, maxLines: 1 });
    }
  } else {
    // No billing words (prepaid, billed monthly…): the slip is stuck on the parcel.
    const foot = `${s.incomplete ? "DETAILS PENDING · " : ""}Booked ${fmtDate(s.bookedAt)}`;
    if (rTop + rh + 7 <= y + h - pad) pdf.text(foot, ix, y + h - pad - 7, { size: 5.8, bold: s.incomplete, color: s.incomplete ? COLOR.danger : COLOR.muted, width: iw, maxLines: 1 });
  }
}

const POS_W = 80 * MM;

/** Height of a POS receipt (measured with the same rules it is drawn with). */
function posReceipt(pdf: PdfWriter, brand: Brand, s: ShipmentDoc, draw: boolean): number {
  const charge = brand.showDeliveryCharge !== false && !s.chargesOff;
  const pad = 10;
  const iw = POS_W - pad * 2;
  let y = pad;
  const t = (text: string, o: Parameters<PdfWriter["text"]>[3]) => (draw ? pdf.text(text, pad, y, { width: iw, ...o }) : pdf.measure(text, { width: iw, ...o }));
  if (brand.logo) {
    if (draw) pdf.brandMark(brand, pad, y, 22, { maxW: iw, align: "center" });
    y += 26;
  } else y += t(brand.appName, { size: 12, bold: true, align: "center" });
  if (brand.support) y += t(`Support: ${brand.support}`, { size: 7, align: "center", color: COLOR.muted, maxLines: 2 });
  if (brand.bin && brand.vatRate > 0) y += t(`BIN ${brand.bin}`, { size: 7, align: "center", color: COLOR.muted });
  y += 4;
  y += t(KIND[s.line].toUpperCase(), { size: 8, bold: true, align: "center" });
  if (draw) pdf.barcode(s.trackingId, pad, y + 2, iw, 34);
  y += 38;
  y += t(s.trackingId, { size: 10, bold: true, align: "center" });
  if (draw) pdf.line(pad, y + 3, pad + iw, y + 3, { dash: 2, color: COLOR.muted });
  y += 7;
  const rows: [string, string][] = [
    ["Booked", fmtDateTime(s.bookedAt)],
    ["From", `${s.merchant}${s.merchantCode ? ` (${s.merchantCode})` : ""}`],
    ["To", `${s.recipient.name ?? "Recipient pending"}, ${s.recipient.phone ?? "phone pending"}`],
    ["Address", addressText(s.address.street, s.address.area, s.address.zone, s.address.district) || "Address pending"],
    ["Service", `${s.service} · ${s.deliveryMode}`],
    ...((s.priority ? [["Priority", s.priority]] : []) as [string, string][]),
    ...((isDoc(s)
      ? [["Doc. type", s.product ?? "—"]]
      : [
          ["Product", [s.product, s.productType].filter(Boolean).join(" · ")],
          ["Weight", `${s.weightKg} kg`],
        ]) as [string, string][]),
    ["At hub", fmtDateTime(s.hubReceivedAt)],
    ...(s.orderRef ? ([[isDoc(s) ? "Reference" : "Order ref", s.orderRef]] as [string, string][]) : []),
  ];
  for (const [k, v] of rows) {
    const h = draw ? pdf.text(v, pad + 52, y, { size: 7.5, width: iw - 52, maxLines: 3 }) : pdf.measure(v, { size: 7.5, width: iw - 52, maxLines: 3 });
    if (draw) pdf.text(k, pad, y, { size: 7.5, bold: true, color: COLOR.muted, width: 50 });
    y += h + 1;
  }
  if (draw) pdf.line(pad, y + 2, pad + iw, y + 2, { dash: 2, color: COLOR.muted });
  y += 6;
  for (const l of charge ? s.chargeLines : []) {
    if (draw) {
      pdf.text(l.label, pad, y, { size: 7.5, width: iw - 60, maxLines: 2 });
      pdf.text(fmtAmount(l.amount), pad + iw - 60, y, { size: 7.5, width: 60, align: "right" });
    }
    y += pdf.measure(l.label, { size: 7.5, width: iw - 60, maxLines: 2 });
  }
  const sum: [string, string, boolean][] = [
    ...(charge && brand.vatRate > 0 ? ([[`VAT ${brand.vatRate}% (included)`, fmtAmount(s.vat), false]] as [string, string, boolean][]) : []),
    ...(charge ? ([["Delivery charge", `৳ ${fmtAmount(s.total)}`, true]] as [string, string, boolean][]) : []),
    ...(isDoc(s) ? [] : ([["COD to collect", `৳ ${fmtAmount(s.codAmount)}`, true]] as [string, string, boolean][])),
  ];
  y += 3;
  for (const [k, v, strong] of sum) {
    if (draw) {
      pdf.text(k, pad, y, { size: strong ? 9 : 7.5, bold: strong, width: iw - 70 });
      pdf.text(v, pad + iw - 70, y, { size: strong ? 9 : 7.5, bold: strong, width: 70, align: "right" });
    }
    y += (strong ? 9 : 7.5) * 1.3 + 1;
  }
  y += 4;
  y += t(s.payment, { size: 7.5, bold: true, align: "center", maxLines: 2 });
  if (s.incomplete) y += t("DETAILS PENDING", { size: 9, bold: true, align: "center", color: COLOR.danger });
  // Received by: filled in by hand at the door.
  y += 6;
  for (const line of ["Received by (Name): ...................................", "Relation: ................ Date: ................"]) y += t(line, { size: 7, color: COLOR.faint, maxLines: 1 }) + 9;
  if (draw) pdf.qr(s.trackingUrl, pad + iw / 2 - 30, y + 4, 60);
  y += 66;
  y += t("Scan to track · thank you", { size: 7, align: "center", color: COLOR.muted });
  return y + pad;
}

export function drawShipmentInvoices(pdf: PdfWriter, brand: Brand, items: ShipmentDoc[], layout: InvoiceLayout, meta: DocMeta) {
  if (layout === "a4") {
    for (const s of items) fullInvoice(pdf, brand, s, meta);
    footers(pdf, brand, meta);
    return;
  }
  if (layout === "pos") {
    for (const s of items) {
      const h = Math.ceil(posReceipt(pdf, brand, s, false));
      pdf.addPage([POS_W, h]);
      posReceipt(pdf, brand, s, true);
    }
    return;
  }
  // 4 / 8 per A4: the sheets are cut after printing, so no page header or footer ("Page x of y") —
  // only the invoice cells, on an even grid with the same margin all round (each cell carries the
  // company name itself).
  const per = layout === "a4-4" ? 4 : 8;
  const cols = 2;
  const rows = per / cols;
  // Room to cut: the page is split into equal pieces (cut on the faint dashed lines) and each slip sits in the
  // middle of its piece with the same white margin on every side, so it stays centred after cutting.
  const edge = 14;
  const gap = edge * 2;
  const cw = (A4[0] - edge * 2 - gap * (cols - 1)) / cols;
  const ch = (A4[1] - edge * 2 - gap * (rows - 1)) / rows;
  for (let i = 0; i < items.length; i += per) {
    pdf.addPage();
    const cut = { color: "#b8c0ca", width: 0.5, dash: 3 };
    pdf.line(A4[0] / 2, 4, A4[0] / 2, A4[1] - 4, cut);
    for (let r = 1; r < rows; r++) pdf.line(4, (A4[1] / rows) * r, A4[0] - 4, (A4[1] / rows) * r, cut);
    items.slice(i, i + per).forEach((s, k) => {
      const cx = edge + (k % cols) * (cw + gap);
      const cy = edge + Math.floor(k / cols) * (ch + gap);
      if (per === 8) cellInvoice(pdf, brand, s, cx, cy, cw, ch, true);
      else quarterInvoice(pdf, brand, s, cx, cy, cw, ch);
    });
  }
}

/** The order / shipment list (landscape A4 table with totals). */
export function drawShipmentList(pdf: PdfWriter, brand: Brand, items: ShipmentDoc[], meta: DocMeta) {
  pdf.addPage();
  let y = header(pdf, brand, meta);
  const newPage = () => compactHeader(pdf, brand, meta);
  const cod = items.reduce((n, s) => n + s.codAmount, 0);
  const charges = items.reduce((n, s) => n + s.total, 0);
  y = table(pdf, {
    y,
    newPage,
    size: 7.5,
    columns: [
      { header: "#", width: 0.45 },
      { header: "Tracking ID", width: 2.1, bold: true },
      { header: "Merchant / sender", width: 2 },
      { header: "Recipient", width: 2.2 },
      { header: "Destination", width: 2.4 },
      { header: "Service", width: 1.3 },
      { header: "Weight", width: 0.8, align: "right" },
      { header: "COD (৳)", width: 1.1, align: "right" },
      { header: "Charge (৳)", width: 1.1, align: "right" },
      { header: "Status", width: 1.6 },
      { header: "Rider", width: 1.5 },
    ],
    rows: items.map((s, i) => [
      String(i + 1),
      { text: s.trackingId, sub: s.orderRef ? `ref ${s.orderRef}` : undefined },
      s.merchant,
      { text: s.recipient.name ?? "Pending", sub: s.recipient.phone ?? undefined, color: s.recipient.name ? undefined : COLOR.danger },
      [s.address.zone, s.address.district].filter(Boolean).join(", ") || "Pending",
      s.service,
      isDoc(s) ? "—" : `${s.weightKg} kg`,
      !isDoc(s) && s.codAmount ? fmtAmount(s.codAmount) : "—",
      fmtAmount(s.total),
      { text: s.statusLabel, sub: s.incomplete ? "Details pending" : undefined },
      s.rider ?? "—",
    ]),
    foot: [["", `${items.length} shipment(s)`, "", "", "", "", "", fmtAmount(cod), fmtAmount(charges), "", ""]],
  });
  footers(pdf, brand, meta);
  return y;
}
