import { useEffect, useMemo, useRef, useState } from "react";
import { jsPDF } from "jspdf";
import QRCode from "qrcode";
import { ADDRESS, EMAIL, GST, PHONE_LINES, WEB } from "@/lib/content";
import { lookupGstin } from "@/lib/gst-lookup";
import { buildInvoicePdf } from "./invoice-layout";

const STORE = "nirmata-gst-invoices";
const BANK_STORE = "nirmata-gst-bank";
const PARTY_STORE = "nirmata-gst-parties";
const RATES = [0, 5, 18, 40] as const;

const GST_STATES: Record<string, string> = {
  "01": "Jammu and Kashmir",
  "02": "Himachal Pradesh",
  "03": "Punjab",
  "04": "Chandigarh",
  "05": "Uttarakhand",
  "06": "Haryana",
  "07": "Delhi",
  "08": "Rajasthan",
  "09": "Uttar Pradesh",
  "10": "Bihar",
  "11": "Sikkim",
  "12": "Arunachal Pradesh",
  "13": "Nagaland",
  "14": "Manipur",
  "15": "Mizoram",
  "16": "Tripura",
  "17": "Meghalaya",
  "18": "Assam",
  "19": "West Bengal",
  "20": "Jharkhand",
  "21": "Odisha",
  "22": "Chhattisgarh",
  "23": "Madhya Pradesh",
  "24": "Gujarat",
  "26": "Dadra and Nagar Haveli and Daman and Diu",
  "27": "Maharashtra",
  "29": "Karnataka",
  "30": "Goa",
  "31": "Lakshadweep",
  "32": "Kerala",
  "33": "Tamil Nadu",
  "34": "Puducherry",
  "35": "Andaman and Nicobar Islands",
  "36": "Telangana",
  "37": "Andhra Pradesh",
  "38": "Ladakh",
};

type Bank = { bankName: string; branch: string; account: string; ifsc: string; upi: string };

function loadBank(): Bank | null {
  try {
    const raw = localStorage.getItem(BANK_STORE);
    return raw ? (JSON.parse(raw) as Bank) : null;
  } catch {
    return null;
  }
}

function saveBank(bank: Bank) {
  localStorage.setItem(BANK_STORE, JSON.stringify(bank));
}

function supplyFromGstin(value: string) {
  const code = value.trim().toUpperCase().slice(0, 2);
  const place = GST_STATES[code];
  if (!place) return null;
  return { place, supply: code === "29" ? ("intra" as const) : ("inter" as const) };
}

type Party = {
  gstin: string;
  client: string;
  address: string;
  phone: string;
  email: string;
};

function loadParties(): Party[] {
  try {
    const raw = localStorage.getItem(PARTY_STORE);
    const parsed = raw ? (JSON.parse(raw) as Party[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function rememberParty(party: Party) {
  if (!party.gstin) return;
  const next = [party, ...loadParties().filter((item) => item.gstin !== party.gstin)].slice(0, 80);
  localStorage.setItem(PARTY_STORE, JSON.stringify(next));
}

const fieldClass =
  "w-full rounded-md border border-line bg-card px-3 py-2.5 text-base text-ink outline-none focus:border-navy";

type Line = { description: string; hsn: string; qty: string; unit: string; rate: string };

type Invoice = {
  id: string;
  number: string;
  date: string;
  client: string;
  gstin: string;
  address: string;
  phone: string;
  email: string;
  place: string;
  supply: "intra" | "inter";
  gstMode: "excluded" | "included";
  rate: number;
  tds?: number;
  retention?: number;
  notes: string;
  status: "unpaid" | "paid";
  challan: string;
  challanDate: string;
  eway: string;
  transport: string;
  transportId: string;
  dueDate?: string;
  bankName: string;
  branch: string;
  account: string;
  ifsc: string;
  upi: string;
  lines: Line[];
};

const PREVIOUS_TERMS =
  "Subject to Belagavi jurisdiction. Payment is due as agreed. Responsibility for the billed work ends on completion and handover.";

const PREVIOUS_TERMS_LONG = [
  "1. Payment is due within 7 days of the invoice date. After that, interest at the prevailing rate shall apply until the amount is received.",
  "2. This invoice is valid for one month from the invoice date.",
  "3. Subject to the jurisdiction of the courts at Belagavi.",
  "4. Any discrepancy must be notified in writing within 7 days of receipt, failing which the invoice shall be treated as accepted.",
  "5. The bill covers only the work described. Extra items, variations and delays are charged separately.",
  "6. Responsibility for the billed work ends on completion and handover.",
  "7. GST is charged as shown. If TDS is deducted, the certificate shall be sent to us.",
  "8. Cheque return or failed transfer charges are payable by the client.",
].join("\n");

const DEFAULT_TERMS = [
  "1. Payment is due within 15 days of the invoice date.",
  "2. Late payments may incur a fee of 1.5% per month.",
  "3. All disputes must be reported within 3 days of the invoice date.",
  "4. Please reference the invoice number in all communications.",
  "5. Goods and services will remain the property of the seller until payment is received in full.",
].join("\n");

function termsText(notes: string) {
  const text = notes.trim();
  if (!text || text === PREVIOUS_TERMS || text === PREVIOUS_TERMS_LONG) return DEFAULT_TERMS;
  return text;
}

const emptyLine = (): Line => ({ description: "", hsn: "", qty: "1", unit: "Nos", rate: "" });

function today() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function plusDays(iso: string, days: number) {
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return today();
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function fyLabel(date: string) {
  const [yearText, monthText] = date.split("-");
  const year = Number(yearText);
  const month = Number(monthText);
  const start = month >= 4 ? year : year - 1;
  return `${start}-${String(start + 1).slice(2)}`;
}

function nextNumber(records: Invoice[], date: string) {
  const prefix = `NG/${fyLabel(date)}/`;
  const seq = records.reduce((max, record) => {
    if (!record.number.startsWith(prefix)) return max;
    const value = Number(record.number.slice(prefix.length));
    return Number.isFinite(value) ? Math.max(max, value) : max;
  }, 0);
  return `${prefix}${String(seq + 1).padStart(3, "0")}`;
}

function rupees(value: number) {
  return value.toLocaleString("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 });
}

function round2(value: number) {
  return Math.round(value * 100) / 100;
}

const BELOW_TWENTY = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function underHundred(value: number) {
  if (value < 20) return BELOW_TWENTY[value];
  const ten = Math.floor(value / 10);
  const one = value % 10;
  return one ? `${TENS[ten]} ${BELOW_TWENTY[one]}` : TENS[ten];
}

function underThousand(value: number) {
  if (value < 100) return underHundred(value);
  const hundred = Math.floor(value / 100);
  const rest = value % 100;
  return rest ? `${BELOW_TWENTY[hundred]} Hundred ${underHundred(rest)}` : `${BELOW_TWENTY[hundred]} Hundred`;
}

function indianWords(value: number) {
  if (value === 0) return "Zero";
  const crore = Math.floor(value / 10000000);
  const lakh = Math.floor((value % 10000000) / 100000);
  const thousand = Math.floor((value % 100000) / 1000);
  const rest = value % 1000;
  const parts = [
    crore ? `${underThousand(crore)} Crore` : "",
    lakh ? `${underThousand(lakh)} Lakh` : "",
    thousand ? `${underThousand(thousand)} Thousand` : "",
    rest ? underThousand(rest) : "",
  ];
  return parts.filter(Boolean).join(" ");
}

function amountInWords(value: number) {
  const rupee = Math.floor(value);
  const paise = Math.round((value - rupee) * 100);
  const rupeeWords = `Rupees ${indianWords(rupee)}`;
  if (!paise) return `${rupeeWords} Only`;
  return `${rupeeWords} and ${indianWords(paise)} Paise Only`;
}

function lineAmount(line: Line) {
  const qty = Number(line.qty);
  const rate = Number(line.rate);
  if (!line.description.trim()) return null;
  if (!Number.isFinite(qty) || qty <= 0 || !Number.isFinite(rate) || rate < 0) return null;
  return round2(qty * rate);
}

function totals(invoice: Pick<Invoice, "lines" | "rate" | "supply" | "gstMode">) {
  const included = invoice.gstMode === "included";
  const rows = invoice.lines
    .map((line) => ({ line, gross: lineAmount(line) }))
    .filter((row): row is { line: Line; gross: number } => row.gross !== null)
    .map((row) => {
      if (included) {
        const taxable = round2(row.gross / (1 + invoice.rate / 100));
        const tax = round2(row.gross - taxable);
        return { line: row.line, amount: taxable, tax, total: row.gross };
      }
      const tax = round2((row.gross * invoice.rate) / 100);
      return { line: row.line, amount: row.gross, tax, total: round2(row.gross + tax) };
    });
  const taxable = round2(rows.reduce((sum, row) => sum + row.amount, 0));
  const tax = round2(rows.reduce((sum, row) => sum + row.tax, 0));
  const total = round2(rows.reduce((sum, row) => sum + row.total, 0));
  return { rows, taxable, tax, half: round2(tax / 2), total };
}

function percentAmount(base: number, percent: number | undefined) {
  const pct = Number(percent) || 0;
  if (pct <= 0) return 0;
  return round2((base * Math.min(pct, 100)) / 100);
}

function payable(invoice: Pick<Invoice, "lines" | "rate" | "supply" | "gstMode" | "tds" | "retention">) {
  const math = totals(invoice);
  const tdsAmount = percentAmount(math.taxable, invoice.tds);
  const retentionAmount = percentAmount(math.taxable, invoice.retention);
  const net = round2(Math.max(0, math.total - tdsAmount - retentionAmount));
  return { ...math, tdsAmount, retentionAmount, net };
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

function blobToBase64(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? "").split(",")[1] ?? "");
    reader.onerror = () => reject(new Error("Could not read the invoice."));
    reader.readAsDataURL(blob);
  });
}

function plain(value: number) {
  return value.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function prettyDate(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return iso || "—";
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${String(day).padStart(2, "0")}-${months[month - 1]}-${year}`;
}

function linesFor(pdf: jsPDF, text: string, width: number, size: number, bold = false) {
  pdf.setFont("helvetica", bold ? "bold" : "normal");
  pdf.setFontSize(size);
  return pdf.splitTextToSize(text || "—", width) as string[];
}

function clip(pdf: jsPDF, text: string, width: number) {
  return linesFor(pdf, text, width, pdf.getFontSize())[0] || "—";
}
function drawFitted(
  pdf: jsPDF,
  text: string,
  right: number,
  baseline: number,
  maxWidth: number,
  size: number,
  bold = false,
) {
  pdf.setFont("helvetica", bold ? "bold" : "normal");
  let next = size;
  pdf.setFontSize(next);
  while (next > 5.5 && pdf.getTextWidth(text) > maxWidth) {
    next -= 0.3;
    pdf.setFontSize(next);
  }
  pdf.text(text, right, baseline, { align: "right" });
}

const STYLE_STORE = "nirmata-gst-layout";

type InvoiceLayout = "navy" | "ink" | "ledger";
type Rgb = readonly [number, number, number];

const LAYOUTS: Record<
  InvoiceLayout,
  {
    label: string;
    note: string;
    ink: Rgb;
    rule: Rgb;
    head: Rgb;
    headInk: Rgb;
    band: Rgb;
    soft: Rgb;
    zebra: Rgb | null;
    filledHeader: boolean;
  }
> = {
  navy: {
    label: "Navy",
    note: "Branded header, navy table and total.",
    ink: [12, 36, 112],
    rule: [12, 36, 112],
    head: [12, 36, 112],
    headInk: [255, 255, 255],
    band: [12, 36, 112],
    soft: [236, 240, 250],
    zebra: [244, 246, 252],
    filledHeader: true,
  },
  ink: {
    label: "Ink",
    note: "Black rules only. Best when the page will be photocopied.",
    ink: [20, 20, 20],
    rule: [20, 20, 20],
    head: [255, 255, 255],
    headInk: [20, 20, 20],
    band: [20, 20, 20],
    soft: [245, 245, 245],
    zebra: null,
    filledHeader: false,
  },
  ledger: {
    label: "Ledger",
    note: "Warm rules, with a tint on the work column.",
    ink: [92, 48, 22],
    rule: [120, 78, 42],
    head: [92, 48, 22],
    headInk: [255, 248, 240],
    band: [92, 48, 22],
    soft: [252, 246, 238],
    zebra: [255, 250, 244],
    filledHeader: false,
  },
};

function paint(pdf: jsPDF, color: Rgb) {
  pdf.setTextColor(color[0], color[1], color[2]);
}
function fill(pdf: jsPDF, color: Rgb) {
  pdf.setFillColor(color[0], color[1], color[2]);
}
function rule(pdf: jsPDF, color: Rgb) {
  pdf.setDrawColor(color[0], color[1], color[2]);
}

async function buildPdf(invoice: Invoice, layout: InvoiceLayout = "navy") {
  const theme = LAYOUTS[layout];
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const math = totals(invoice);
  const intra = invoice.supply === "intra";
  const cgst = round2(math.tax / 2);
  const sgst = round2(math.tax - cgst);
  const pan = GST.length >= 12 ? GST.slice(2, 12) : "";
  const phones = PHONE_LINES[0].phones;
  const qtyTotal = math.rows.reduce((sum, row) => sum + Number(row.line.qty), 0);
  const unit = math.rows.every((row) => row.line.unit === math.rows[0]?.line.unit) ? math.rows[0]?.line.unit ?? "" : "";

  let logo = "";
  try {
    const response = await fetch("/brand/mark.png");
    if (response.ok) {
      const bytes = new Uint8Array(await response.arrayBuffer());
      let binary = "";
      for (const byte of bytes) binary += String.fromCharCode(byte);
      logo = `data:image/png;base64,${btoa(binary)}`;
    }
  } catch {
    // The invoice still prints if the mark cannot be loaded.
  }

  pdf.setDrawColor(12, 36, 112);
  pdf.setLineWidth(0.35);
  const headerInk: Rgb = theme.filledHeader ? [255, 255, 255] : theme.ink;
  if (theme.filledHeader) {
    fill(pdf, theme.band);
    pdf.rect(8, 6, 194, 16, "F");
  } else {
    rule(pdf, theme.rule);
    pdf.line(8, 6, 202, 6);
  }
  if (logo) pdf.addImage(logo, "PNG", 9, 8.2, 11.5, 11.5);
  paint(pdf, headerInk);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(12);
  pdf.text("NIRMATA GROUP", 22.5, 12.2);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(6.5);
  pdf.text("Engineers, Contractors & Legal Advisors", 22.5, 16.6);
  pdf.setFontSize(7);
  pdf.text(`${phones[0].display}    ${phones[1].display}    ${WEB}`, 200, 12.2, { align: "right" });
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(6.5);
  pdf.text(`${EMAIL}    GSTIN ${GST}`, 200, 16.6, { align: "right" });
  paint(pdf, theme.filledHeader ? [30, 30, 30] : theme.ink);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(6.5);
  pdf.text(ADDRESS, 8, 26);
  rule(pdf, theme.rule);
  pdf.line(8, 28, 202, 28);

  rule(pdf, theme.rule);
  pdf.setLineWidth(0.25);
  pdf.setTextColor(0, 0, 0);

  let y = 30;
  pdf.rect(8, y, 194, 7);
  pdf.line(78, y, 78, y + 7);
  pdf.line(150, y, 150, y + 7);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8);
  pdf.text(`PAN : ${pan}`, 10, y + 4.7);
  pdf.setFontSize(11);
  pdf.text("TAX INVOICE", 114, y + 5, { align: "center" });
  pdf.setFontSize(6.5);
  pdf.text("ORIGINAL FOR RECIPIENT", 176, y + 4.6, { align: "center" });
  y += 7;

  const splitX = 108;
  const custRows = [
    ["M/S", invoice.client || "—"],
    ["Address", invoice.address || "—"],
    ["Phone", invoice.phone || "—"],
    ["Email", invoice.email || "—"],
    ["GSTIN", invoice.gstin || "Unregistered"],
    ["Place of Supply", invoice.place || "—"],
  ].map(([label, value]) => ({
    label,
    lines: linesFor(pdf, value, 66, 8),
  }));
  const custBody = custRows.reduce((sum, row) => sum + Math.max(6, row.lines.length * 3.6 + 1.6), 0);
  const infoH = Math.max(8 + custBody, 40);
  pdf.rect(8, y, 194, infoH);
  pdf.line(splitX, y, splitX, y + infoH);
  pdf.setFillColor(245, 245, 245);
  pdf.rect(8, y, splitX - 8, 6.4, "FD");
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8);
  pdf.text("Customer Detail", 10, y + 4.4);

  let cy = y + 10.2;
  for (const row of custRows) {
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(7);
    pdf.text(row.label, 10, cy);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    row.lines.forEach((line, index) => pdf.text(line, 38, cy + index * 3.6));
    cy += Math.max(6, row.lines.length * 3.6 + 1.6);
  }

  const meta: [string, string, string, string][] = [
    ["Invoice No.", invoice.number, "Invoice Date", prettyDate(invoice.date)],
    ["Challan No.", invoice.challan || "—", "Challan Date", invoice.challanDate ? prettyDate(invoice.challanDate) : "—"],
    ["E-Way Bill No.", invoice.eway || "—", "", ""],
    ["Transport", invoice.transport || "—", "", ""],
    ["Transport ID", invoice.transportId || "—", "", ""],
  ];
  const metaH = infoH / meta.length;
  meta.forEach((row, index) => {
    const top = y + index * metaH;
    if (index > 0) pdf.line(splitX, top, 202, top);
    if (row[2]) pdf.line(158, top, 158, top + metaH);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(7);
    pdf.text(row[0], splitX + 2, top + 4.6);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7.5);
    const valueX = splitX + 26;
    const valueW = row[2] ? 156 - valueX : 200 - valueX;
    pdf.text(linesFor(pdf, row[1], Math.max(valueW, 8), 7.5)[0] ?? "—", valueX, top + 4.6);
    if (row[2]) {
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(7);
      pdf.text(row[2], 160, top + 4.6);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(7.5);
      pdf.text(row[3], 176, top + 4.6);
    }
  });
  y += infoH;

  type Col = { key: string; label: string; w: number; align?: "right" | "left"; money?: boolean };
  const cols: Col[] = intra
    ? [
        { key: "sr", label: "Sr.", w: 8 },
        { key: "name", label: "Description of work", w: 68 },
        { key: "hsn", label: "HSN / SAC", w: 14 },
        { key: "qty", label: "Qty", w: 14 },
        { key: "rate", label: invoice.gstMode === "included" ? "Rate incl." : "Rate", w: 20, align: "right", money: true },
        { key: "taxable", label: "Taxable Value", w: 20, align: "right", money: true },
        { key: "cgst", label: `CGST ${invoice.rate / 2}%`, w: 16, align: "right", money: true },
        { key: "sgst", label: `SGST ${invoice.rate / 2}%`, w: 16, align: "right", money: true },
        { key: "total", label: "Total", w: 18, align: "right", money: true },
      ]
    : [
        { key: "sr", label: "Sr.", w: 8 },
        { key: "name", label: "Description of work", w: 84 },
        { key: "hsn", label: "HSN / SAC", w: 14 },
        { key: "qty", label: "Qty", w: 14 },
        { key: "rate", label: invoice.gstMode === "included" ? "Rate incl." : "Rate", w: 20, align: "right", money: true },
        { key: "taxable", label: "Taxable Value", w: 20, align: "right", money: true },
        { key: "igst", label: `IGST ${invoice.rate}%`, w: 16, align: "right", money: true },
        { key: "total", label: "Total", w: 18, align: "right", money: true },
      ];

  const headH = 9;
  fill(pdf, theme.head);
  rule(pdf, theme.rule);
  pdf.rect(8, y, 194, headH, "FD");
  let hx = 8;
  cols.forEach((col) => {
    pdf.line(hx, y, hx, y + headH);
    const head = linesFor(pdf, col.label, col.w - 2, 6, true);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(6);
    paint(pdf, theme.headInk);
    head.slice(0, 2).forEach((line, index) => {
      const tx = col.align === "right" ? hx + col.w - 1 : hx + 1;
      pdf.text(line, tx, y + 3.8 + index * 2.8, { align: col.align === "right" ? "right" : "left" });
    });
    hx += col.w;
  });
  pdf.line(202, y, 202, y + headH);
  y += headH;

  const halfRate = invoice.rate / 2;
  math.rows.forEach((row, index) => {
    const lineCgst = round2(row.tax / 2);
    const lineSgst = round2(row.tax - lineCgst);
    const lineTotal = row.total;
    const nameCol = cols.find((col) => col.key === "name");
    const nameLines = linesFor(pdf, row.line.description, (nameCol?.w ?? 50) - 2, 7.5);
    const rowH = Math.max(8, nameLines.length * 3.5 + 3);
    if (y > 248) {
      pdf.addPage();
      y = 12;
    }
    pdf.setTextColor(20, 20, 20);
    if (theme.zebra && index % 2 === 1) {
      fill(pdf, theme.zebra);
      pdf.rect(8, y, 194, rowH, "F");
    }
    rule(pdf, theme.rule);
    pdf.rect(8, y, 194, rowH);
    const values: Record<string, string> = intra
      ? {
          sr: String(index + 1),
          name: row.line.description,
          hsn: row.line.hsn || "—",
          qty: `${row.line.qty} ${row.line.unit}`,
          rate: plain(Number(row.line.rate)),
          taxable: plain(row.amount),
          cgst: plain(lineCgst),
          sgst: plain(lineSgst),
          total: plain(lineTotal),
        }
      : {
          sr: String(index + 1),
          name: row.line.description,
          hsn: row.line.hsn || "—",
          qty: `${row.line.qty} ${row.line.unit}`,
          rate: plain(Number(row.line.rate)),
          taxable: plain(row.amount),
          igst: plain(row.tax),
          total: plain(lineTotal),
        };
    let x = 8;
    cols.forEach((col) => {
      pdf.line(x, y, x, y + rowH);
      if (col.key === "name") {
        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(7.5);
        nameLines.forEach((line, lineIndex) => pdf.text(line, x + 1.2, y + 4.2 + lineIndex * 3.5));
      } else if (col.money) {
        drawFitted(pdf, values[col.key] ?? "", x + col.w - 1.2, y + rowH / 2 + 1.2, col.w - 2.2, 7);
      } else {
        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(7);
        pdf.text(values[col.key] ?? "", x + 1.2, y + rowH / 2 + 1.2);
      }
      x += col.w;
    });
    pdf.line(202, y, 202, y + rowH);
    y += rowH;
  });

  const totalValues: Record<string, string> = intra
    ? {
        name: "Total",
        qty: `${plain(qtyTotal).replace(/\.00$/, "")} ${unit}`.trim(),
        taxable: plain(math.taxable),
        cgst: plain(cgst),
        sgst: plain(sgst),
        total: plain(math.total),
      }
    : {
        name: "Total",
        qty: `${plain(qtyTotal).replace(/\.00$/, "")} ${unit}`.trim(),
        taxable: plain(math.taxable),
        igst: plain(math.tax),
        total: plain(math.total),
      };
  fill(pdf, theme.soft);
  rule(pdf, theme.rule);
  pdf.rect(8, y, 194, 8, "FD");
  let tx = 8;
  cols.forEach((col) => {
    pdf.line(tx, y, tx, y + 8);
    const value = totalValues[col.key] ?? "";
    if (col.money) drawFitted(pdf, value, tx + col.w - 1.2, y + 5.3, col.w - 2.2, 7, true);
    else if (value) {
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(7.5);
      pdf.text(value, tx + 1.2, y + 5.3);
    }
    tx += col.w;
  });
  pdf.line(202, y, 202, y + 8);
  y += 8;

  const summary = intra
    ? [
        ["Taxable Amount", plain(math.taxable)],
        [`Add : CGST ${halfRate}%`, plain(cgst)],
        [`Add : SGST ${halfRate}%`, plain(sgst)],
        ["Total Tax", plain(math.tax)],
      ]
    : [
        ["Taxable Amount", plain(math.taxable)],
        [`Add : IGST ${invoice.rate}%`, plain(math.tax)],
        ["Total Tax", plain(math.tax)],
      ];
  const words = linesFor(pdf, amountInWords(math.total).toUpperCase(), 96, 8, true);
  const summaryH = Math.max(20 + summary.length * 6, 14 + words.length * 4.2);
  pdf.rect(8, y, 110, summaryH);
  pdf.rect(118, y, 84, summaryH);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8);
  pdf.text("Total in words", 10, y + 5);
  words.slice(0, 6).forEach((line, index) => pdf.text(line, 10, y + 11 + index * 4));

  summary.forEach((row, index) => {
    const line = y + 6 + index * 6;
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.text(row[0], 121, line);
    drawFitted(pdf, row[1], 199, line, 38, 8);
    pdf.line(118, line + 2, 202, line + 2);
  });
  const totalBand = y + 8 + summary.length * 6;
  pdf.setFillColor(theme.band[0], theme.band[1], theme.band[2]);
  pdf.rect(118.15, totalBand - 3.2, 83.7, y + summaryH - (totalBand - 3.2), "F");
  pdf.setTextColor(255, 255, 255);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8);
  pdf.text("Total Amount", 121, totalBand + 1.2);
  drawFitted(pdf, `Rs. ${plain(math.total)}`, 199, totalBand + 1.2, 42, 8, true);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(6);
  pdf.text("(E & O.E.)", 199, y + summaryH - 1.8, { align: "right" });
  pdf.setTextColor(0, 0, 0);
  y += summaryH;

  const qr = invoice.upi.includes("@")
    ? await QRCode.toDataURL(
        `upi://pay?${new URLSearchParams({
          pa: invoice.upi.trim(),
          pn: "Nirmata Group",
          am: math.total.toFixed(2),
          cu: "INR",
          tn: invoice.number || "Invoice",
        }).toString()}`,
        { margin: 1, width: 220, errorCorrectionLevel: "M" },
      )
    : "";
  const footH = 18;
  fill(pdf, theme.soft);
  rule(pdf, theme.rule);
  pdf.rect(8, y, 194, footH, "FD");
  if (qr) pdf.line(136, y, 136, y + footH);
  pdf.line(154, y, 154, y + footH);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(7);
  pdf.text("Bank", 10, y + 5.5);
  const bankLine = [
    invoice.bankName,
    invoice.branch,
    invoice.account ? `A/c ${invoice.account}` : "",
    invoice.ifsc ? `IFSC ${invoice.ifsc}` : "",
    invoice.upi ? `UPI ${invoice.upi}` : "",
  ]
    .filter(Boolean)
    .join("   ·   ");
  const bankLines = linesFor(pdf, bankLine || "—", (qr ? 136 : 154) - 22, 6.5);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(6.5);
  bankLines.slice(0, 2).forEach((line, index) => pdf.text(line, 22, y + 5.5 + index * 3.3));
  if (qr) {
    pdf.addImage(qr, "PNG", 138, y + 1.6, 14, 14);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(5);
    pdf.text("Pay using UPI", 145, y + 16.8, { align: "center" });
  }
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8);
  pdf.text("For Nirmata Group", 200, y + 6, { align: "right" });
  pdf.setFont("helvetica", "italic");
  pdf.setFontSize(6);
  pdf.setTextColor(80, 80, 80);
  pdf.text("Computer generated invoice.", 200, y + 10.5, { align: "right" });
  pdf.setTextColor(0, 0, 0);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(6.5);
  pdf.text("Authorised Signatory", 200, y + 15.2, { align: "right" });
  y += footH;

  const terms = termsText(invoice.notes);
  const termLines = terms
    .split("\n")
    .map((part) => part.trim())
    .filter(Boolean)
    .flatMap((part) => pdf.splitTextToSize(part, 186) as string[]);
  const termH = 8 + termLines.length * 3.4;
  if (y + termH > 287) {
    pdf.addPage();
    y = 12;
  }
  pdf.rect(8, y, 194, termH);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8);
  pdf.text("Terms and Conditions", 10, y + 4.5);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(7);
  termLines.forEach((line, index) => pdf.text(line, 10, y + 9 + index * 3.4));
  y += termH + 5;
  pdf.setFont("helvetica", "italic");
  pdf.text("Thank you for your business.", 8, y);

  return pdf.output("blob") as Blob;
}

function loadRecords() {
  try {
    const raw = localStorage.getItem(STORE);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Invoice[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function GstInvoices({
  onReady,
}: {
  onReady: (file: { name: string; kind: string; data: string }) => void;
}) {
  const [records, setRecords] = useState<Invoice[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [number, setNumber] = useState("");
  const [date, setDate] = useState(today);
  const [dueDate, setDueDate] = useState(plusDays(today(), 15));
  const [client, setClient] = useState("");
  const [gstin, setGstin] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [place, setPlace] = useState("Karnataka");
  const [supply, setSupply] = useState<"intra" | "inter">("intra");
  const [gstMode, setGstMode] = useState<"excluded" | "included">("excluded");
  const [rate, setRate] = useState(18);
  const [tds, setTds] = useState("");
  const [retention, setRetention] = useState("");
  const [notes, setNotes] = useState(DEFAULT_TERMS);
  const [status, setStatus] = useState<"unpaid" | "paid">("unpaid");
  const [challan, setChallan] = useState("");
  const [challanDate, setChallanDate] = useState("");
  const [eway, setEway] = useState("");
  const [transport, setTransport] = useState("");
  const [transportId, setTransportId] = useState("");
  const [bankName, setBankName] = useState("");
  const [branch, setBranch] = useState("");
  const [account, setAccount] = useState("");
  const [ifsc, setIfsc] = useState("");
  const [upi, setUpi] = useState("");
  const [lines, setLines] = useState<Line[]>([emptyLine()]);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const [gstHint, setGstHint] = useState("");
  const [layout, setLayout] = useState<InvoiceLayout>("navy");
  const [loaded, setLoaded] = useState(false);
  const lookupToken = useRef("");

  useEffect(() => {
    const stored = loadRecords();
    const bank = loadBank();
    setRecords(stored);
    setNumber(nextNumber(stored, today()));
    if (bank) {
      setBankName(bank.bankName);
      setBranch(bank.branch);
      setAccount(bank.account);
      setIfsc(bank.ifsc);
      setUpi(bank.upi);
    }
    const savedLayout = localStorage.getItem(STYLE_STORE);
    if (savedLayout === "navy" || savedLayout === "ink" || savedLayout === "ledger") setLayout(savedLayout);
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    localStorage.setItem(STORE, JSON.stringify(records));
  }, [loaded, records]);

  const preview = useMemo(
    () => payable({ lines, rate, supply, gstMode, tds: Number(tds) || 0, retention: Number(retention) || 0 }),
    [lines, rate, supply, gstMode, tds, retention],
  );

  function updateLine(index: number, patch: Partial<Line>) {
    setLines((current) => current.map((line, i) => (i === index ? { ...line, ...patch } : line)));
  }

  function loadInvoice(invoice: Invoice) {
    setEditing(invoice.id);
    setNumber(invoice.number);
    setDate(invoice.date);
    setDueDate(invoice.dueDate || plusDays(invoice.date, 15));
    setClient(invoice.client);
    setGstin(invoice.gstin);
    setAddress(invoice.address);
    setPhone(invoice.phone ?? "");
    setEmail(invoice.email ?? "");
    setPlace(invoice.place);
    setSupply(invoice.supply);
    setGstMode(invoice.gstMode === "included" ? "included" : "excluded");
    setRate(invoice.rate);
    setTds(invoice.tds ? String(invoice.tds) : "");
    setRetention(invoice.retention ? String(invoice.retention) : "");
    setNotes(termsText(invoice.notes));
    setStatus(invoice.status);
    setChallan(invoice.challan ?? "");
    setChallanDate(invoice.challanDate ?? "");
    setEway(invoice.eway ?? "");
    setTransport(invoice.transport ?? "");
    setTransportId(invoice.transportId ?? "");
    setBankName(invoice.bankName ?? "");
    setBranch(invoice.branch ?? "");
    setAccount(invoice.account ?? "");
    setIfsc(invoice.ifsc ?? "");
    setUpi(invoice.upi ?? "");
    setLines(invoice.lines.length ? invoice.lines : [emptyLine()]);
    setNotice("");
  }

  function clearForm() {
    setEditing(null);
    setDate(today());
    setDueDate(plusDays(today(), 15));
    setClient("");
    setGstin("");
    setAddress("");
    setPhone("");
    setEmail("");
    setPlace("Karnataka");
    setSupply("intra");
    setGstMode("excluded");
    setRate(18);
    setTds("");
    setRetention("");
    setNotes(DEFAULT_TERMS);
    setStatus("unpaid");
    setChallan("");
    setChallanDate("");
    setEway("");
    setTransport("");
    setTransportId("");
    setBankName("");
    setBranch("");
    setAccount("");
    setIfsc("");
    setUpi("");
    setLines([emptyLine()]);
    setNumber(nextNumber(records, today()));
    const bank = loadBank();
    if (bank) {
      setBankName(bank.bankName);
      setBranch(bank.branch);
      setAccount(bank.account);
      setIfsc(bank.ifsc);
      setUpi(bank.upi);
    }
    setNotice("");
  }

  function fillParty(invoice: Invoice) {
    setEditing(null);
    setClient(invoice.client);
    setGstin(invoice.gstin ?? "");
    setAddress(invoice.address ?? "");
    setPhone(invoice.phone ?? "");
    setEmail(invoice.email ?? "");
    setPlace(invoice.place || "Karnataka");
    setSupply(invoice.supply);
    setNumber(nextNumber(records, date || today()));
    setNotice(`${invoice.client} is filled in. Add the items and issue the invoice.`);
  }

  function applyGstin(raw: string) {
    const next = raw.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 15);
    setGstin(next);
    const detected = supplyFromGstin(next);
    if (detected) {
      setPlace(detected.place);
      setSupply(detected.supply);
    }
    if (next.length !== 15) {
      setGstHint("");
      return;
    }
    const stateName = detected?.place ?? "";
    const saved =
      loadParties().find((party) => party.gstin === next) ??
      records
        .filter((record) => (record.gstin ?? "").toUpperCase() === next)
        .map((record) => ({
          gstin: next,
          client: record.client,
          address: record.address ?? "",
          phone: record.phone ?? "",
          email: record.email ?? "",
        }))[0];
    if (saved?.client) setClient(saved.client);
    if (saved?.address) setAddress(saved.address);
    if (saved?.phone) setPhone(saved.phone);
    if (saved?.email) setEmail(saved.email);
    lookupToken.current = next;
    setGstHint("Looking up this GSTIN…");
    void lookupGstin({ data: { gstin: next } })
      .then((profile) => {
        if (lookupToken.current !== next) return;
        if (profile.name) setClient(profile.name);
        if (profile.city) setPlace(profile.city);
        const lookedUpAddress = profile.address || (profile.city ? `${profile.city}, ${profile.state || stateName}` : "");
        if (lookedUpAddress && !saved?.address) setAddress(lookedUpAddress);
        if (profile.phone && !saved?.phone) setPhone(profile.phone);
        if (profile.email && !saved?.email) setEmail(profile.email);
        if (profile.name) {
          const contact = Boolean(saved?.phone || saved?.email || profile.phone || profile.email);
          setGstHint(
            contact
              ? `${profile.name} filled from this GSTIN.`
              : `${profile.name} filled. The GST portal does not publish phone or email, so those stay from your last bill for this number.`,
          );
        } else if (saved?.client) {
          setGstHint(`${saved.client} filled from an earlier bill with this GSTIN.`);
        } else {
          setGstHint("No public GST record for that number. Check the digits.");
        }
      })
      .catch(() => {
        if (lookupToken.current !== next) return;
        setGstHint(
          saved?.client
            ? `${saved.client} filled from an earlier bill. The GST register could not be reached.`
            : "Could not reach the GST register. The state is set from the number.",
        );
      });
  }

  function repeatLast() {
    const last = records[0];
    if (!last) return;
    loadInvoice(last);
    setEditing(null);
    setNumber(nextNumber(records, today()));
    setDate(today());
    setDueDate(plusDays(today(), 15));
    setStatus("unpaid");
    setChallan("");
    setChallanDate("");
    setEway("");
    setNotice("Last invoice copied with a new number and today’s date.");
  }

  async function issue() {
    if (!client.trim()) {
      setNotice("Enter the client name.");
      return;
    }
    if (preview.rows.length === 0) {
      setNotice("Add at least one item with a description, quantity and rate.");
      return;
    }
    const invoice: Invoice = {
      id: editing ?? crypto.randomUUID(),
      number: number.trim() || nextNumber(records, date),
      date,
      dueDate,
      client: client.trim(),
      gstin: gstin.trim().toUpperCase(),
      address: address.trim(),
      phone: phone.trim(),
      email: email.trim(),
      place: place.trim(),
      supply,
      gstMode,
      rate,
      tds: Number(tds) || 0,
      retention: Number(retention) || 0,
      notes: notes.trim(),
      status,
      challan: challan.trim(),
      challanDate,
      eway: eway.trim(),
      transport: transport.trim(),
      transportId: transportId.trim(),
      bankName: bankName.trim(),
      branch: branch.trim(),
      account: account.trim(),
      ifsc: ifsc.trim().toUpperCase(),
      upi: upi.trim(),
      lines: preview.rows.map((row) => row.line),
    };
    if (invoice.bankName || invoice.account || invoice.ifsc || invoice.upi) {
      saveBank({
        bankName: invoice.bankName,
        branch: invoice.branch,
        account: invoice.account,
        ifsc: invoice.ifsc,
        upi: invoice.upi,
      });
    }
    if (invoice.gstin) {
      rememberParty({
        gstin: invoice.gstin,
        client: invoice.client,
        address: invoice.address,
        phone: invoice.phone,
        email: invoice.email,
      });
    }
    const next = [invoice, ...records.filter((record) => record.id !== invoice.id)];
    setRecords(next);
    setEditing(invoice.id);
    setNumber(invoice.number);
    const blob = await buildInvoicePdf({ ...invoice, notes: termsText(invoice.notes) });
    const fileName = `${invoice.number.replaceAll("/", "-")}.pdf`;
    download(blob, fileName);
    onReady({ name: fileName, kind: "GST invoice", data: await blobToBase64(blob) });
    setNotice(`${invoice.number} saved in the register and downloaded.`);
  }

  const shown = records.filter((record) => {
    const haystack = `${record.number} ${record.client} ${record.gstin}`.toLowerCase();
    return haystack.includes(query.trim().toLowerCase());
  });
  const outstanding = records
    .filter((record) => record.status === "unpaid")
    .reduce((sum, record) => sum + payable(record).net, 0);
  const clients = records.filter((record, index) => {
    const name = record.client.trim().toLowerCase();
    return name && records.findIndex((item) => item.client.trim().toLowerCase() === name) === index;
  });

  return (
    <section className="rounded-lg border border-line bg-paper p-5 lg:col-span-2" aria-labelledby="gst-invoice-heading">
      <h3 id="gst-invoice-heading" className="font-display text-2xl font-semibold text-navy">
        GST invoice
      </h3>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        Pick a saved client or repeat the last invoice. A GSTIN sets the state and whether the tax is CGST + SGST or IGST. The number, date and total are filled in for you.
      </p>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        {clients.length > 0 ? (
          <label className="block min-w-56 flex-1 text-sm font-semibold text-navy">
            Saved client
            <select
              className={`${fieldClass} mt-1.5`}
              value=""
              onChange={(event) => {
                const chosen = records.find((record) => record.id === event.target.value);
                if (chosen) fillParty(chosen);
              }}
            >
              <option value="">Choose a client</option>
              {clients.map((record) => (
                <option key={record.id} value={record.id}>
                  {record.client}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <button
          type="button"
          disabled={records.length === 0}
          onClick={repeatLast}
          className="rounded-md bg-navy px-4 py-2.5 text-sm font-semibold text-on-navy disabled:opacity-40"
        >
          Repeat last invoice
        </button>
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold text-navy">
          Invoice no.
          <input className={`${fieldClass} mt-1.5`} value={number} onChange={(event) => setNumber(event.target.value)} />
        </label>
        <label className="block text-sm font-semibold text-navy">
          Date
          <input
            className={`${fieldClass} mt-1.5`}
            type="date"
            value={date}
            onChange={(event) => {
              setDate(event.target.value);
              setDueDate(plusDays(event.target.value, 15));
            }}
          />
        </label>
        <label className="block text-sm font-semibold text-navy">
          Due date
          <input className={`${fieldClass} mt-1.5`} type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} />
        </label>
        <label className="block text-sm font-semibold text-navy">
          Client
          <input className={`${fieldClass} mt-1.5`} value={client} onChange={(event) => setClient(event.target.value)} />
        </label>
        <div className="sm:col-span-2">
          <label className="block text-sm font-semibold text-navy">
            Client GSTIN
            <span className="mt-1.5 flex gap-2">
              <input
                className={fieldClass}
                value={gstin}
                placeholder="15-character GSTIN"
                onChange={(event) => applyGstin(event.target.value)}
                onBlur={() => {
                  if (gstin.trim().length === 15) applyGstin(gstin);
                }}
              />
              <button
                type="button"
                className="shrink-0 rounded-md bg-navy px-3 text-sm font-semibold text-on-navy"
                onClick={() => applyGstin(gstin)}
              >
                Fill
              </button>
            </span>
          </label>
          {gstHint ? <p className="mt-1.5 text-xs text-navy">{gstHint}</p> : null}
        </div>
        <label className="block text-sm font-semibold text-navy sm:col-span-2">
          Client address
          <input className={`${fieldClass} mt-1.5`} value={address} onChange={(event) => setAddress(event.target.value)} />
        </label>
        <label className="block text-sm font-semibold text-navy">
          Place of supply
          <input className={`${fieldClass} mt-1.5`} value={place} onChange={(event) => setPlace(event.target.value)} />
        </label>
        <label className="block text-sm font-semibold text-navy">
          Supply
          <select
            className={`${fieldClass} mt-1.5`}
            value={supply}
            onChange={(event) => setSupply(event.target.value as "intra" | "inter")}
          >
            <option value="intra">Karnataka — CGST + SGST</option>
            <option value="inter">Other state — IGST</option>
          </select>
        </label>
        <label className="block text-sm font-semibold text-navy">
          Client phone
          <input className={`${fieldClass} mt-1.5`} value={phone} onChange={(event) => setPhone(event.target.value)} />
        </label>
        <label className="block text-sm font-semibold text-navy">
          Client email
          <input className={`${fieldClass} mt-1.5`} value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        <label className="block text-sm font-semibold text-navy">
          Challan no.
          <input className={`${fieldClass} mt-1.5`} value={challan} onChange={(event) => setChallan(event.target.value)} />
        </label>
        <label className="block text-sm font-semibold text-navy">
          Challan date
          <input className={`${fieldClass} mt-1.5`} type="date" value={challanDate} onChange={(event) => setChallanDate(event.target.value)} />
        </label>
        <label className="block text-sm font-semibold text-navy">
          E-way bill no.
          <input className={`${fieldClass} mt-1.5`} value={eway} onChange={(event) => setEway(event.target.value)} />
        </label>
        <label className="block text-sm font-semibold text-navy">
          Transport
          <input className={`${fieldClass} mt-1.5`} value={transport} onChange={(event) => setTransport(event.target.value)} />
        </label>
        <label className="block text-sm font-semibold text-navy">
          Transport ID
          <input className={`${fieldClass} mt-1.5`} value={transportId} onChange={(event) => setTransportId(event.target.value)} />
        </label>
        <label className="block text-sm font-semibold text-navy">
          Bank name
          <input className={`${fieldClass} mt-1.5`} value={bankName} onChange={(event) => setBankName(event.target.value)} />
        </label>
        <label className="block text-sm font-semibold text-navy">
          Branch
          <input className={`${fieldClass} mt-1.5`} value={branch} onChange={(event) => setBranch(event.target.value)} />
        </label>
        <label className="block text-sm font-semibold text-navy">
          Account number
          <input className={`${fieldClass} mt-1.5`} value={account} onChange={(event) => setAccount(event.target.value)} />
        </label>
        <label className="block text-sm font-semibold text-navy">
          IFSC
          <input className={`${fieldClass} mt-1.5`} value={ifsc} onChange={(event) => setIfsc(event.target.value)} />
        </label>
        <label className="block text-sm font-semibold text-navy">
          UPI ID
          <input className={`${fieldClass} mt-1.5`} value={upi} onChange={(event) => setUpi(event.target.value)} placeholder="name@bank" />
        </label>
        <label className="block text-sm font-semibold text-navy sm:col-span-2">
          Terms and conditions
          <textarea className={`${fieldClass} mt-1.5 min-h-40`} value={notes} onChange={(event) => setNotes(event.target.value)} />
        </label>
      </div>
      <div className="mt-4">
        <p className="text-sm font-semibold text-navy">GST rate</p>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {RATES.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={rate === item}
              onClick={() => setRate(item)}
              className={`rounded-full px-3 py-2 text-sm font-semibold ${rate === item ? "bg-navy text-on-navy" : "bg-card text-navy ring-1 ring-line"}`}
            >
              {item}%
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            aria-pressed={gstMode === "excluded"}
            onClick={() => setGstMode("excluded")}
            className={`rounded-full px-3 py-2 text-sm font-semibold ${gstMode === "excluded" ? "bg-navy text-on-navy" : "bg-card text-navy ring-1 ring-line"}`}
          >
            GST excluded
          </button>
          <button
            type="button"
            aria-pressed={gstMode === "included"}
            onClick={() => setGstMode("included")}
            className={`rounded-full px-3 py-2 text-sm font-semibold ${gstMode === "included" ? "bg-navy text-on-navy" : "bg-card text-navy ring-1 ring-line"}`}
          >
            GST included
          </button>
        </div>
        <p className="mt-2 text-xs text-muted">
          {gstMode === "included" ? "The rate already includes GST." : "GST is added on top of the rate."}
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-semibold text-navy">
            TDS %
            <input
              className={`${fieldClass} mt-1.5`}
              inputMode="decimal"
              value={tds}
              placeholder="0"
              onChange={(event) => setTds(event.target.value)}
            />
          </label>
          <label className="block text-sm font-semibold text-navy">
            Retention %
            <input
              className={`${fieldClass} mt-1.5`}
              inputMode="decimal"
              value={retention}
              placeholder="0"
              onChange={(event) => setRetention(event.target.value)}
            />
          </label>
        </div>
        <p className="mt-2 text-xs text-muted">Taken off the taxable value. GST stays as billed, and the final amount is what remains payable.</p>
      </div>
      <div className="mt-5 grid gap-3">
        {lines.map((line, index) => (
          <div key={index} className="grid gap-2 rounded-md border border-line bg-card p-3 sm:grid-cols-6">
            <label className="block text-xs font-semibold text-navy sm:col-span-2">
              Description
              <input className={`${fieldClass} mt-1`} value={line.description} onChange={(event) => updateLine(index, { description: event.target.value })} />
            </label>
            <label className="block text-xs font-semibold text-navy">
              HSN/SAC
              <input className={`${fieldClass} mt-1`} value={line.hsn} onChange={(event) => updateLine(index, { hsn: event.target.value })} />
            </label>
            <label className="block text-xs font-semibold text-navy">
              Qty
              <input className={`${fieldClass} mt-1`} inputMode="decimal" value={line.qty} onChange={(event) => updateLine(index, { qty: event.target.value })} />
            </label>
            <label className="block text-xs font-semibold text-navy">
              Unit
              <input className={`${fieldClass} mt-1`} value={line.unit} onChange={(event) => updateLine(index, { unit: event.target.value })} />
            </label>
            <label className="block text-xs font-semibold text-navy">
              Rate ({gstMode === "included" ? "incl. GST" : "excl. GST"})
              <input className={`${fieldClass} mt-1`} inputMode="decimal" value={line.rate} onChange={(event) => updateLine(index, { rate: event.target.value })} />
            </label>
          </div>
        ))}
      </div>
      <button
        type="button"
        className="mt-3 text-sm font-semibold text-navy"
        onClick={() => setLines((current) => [...current, emptyLine()])}
      >
        Add item
      </button>
      {preview.rows.length > 0 ? (
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <div className="rounded-md bg-card p-3 ring-1 ring-line">
            <dt className="text-muted">Taxable</dt>
            <dd className="mt-1 font-semibold text-navy">{rupees(preview.taxable)}</dd>
          </div>
          <div className="rounded-md bg-card p-3 ring-1 ring-line">
            <dt className="text-muted">{supply === "intra" ? "CGST + SGST" : "IGST"}</dt>
            <dd className="mt-1 font-semibold text-navy">{rupees(preview.tax)}</dd>
          </div>
          <div className={`rounded-md bg-card p-3 ring-1 ring-line ${preview.net === preview.total ? "col-span-2 bg-navy text-on-navy" : ""}`}>
            <dt className={preview.net === preview.total ? "text-on-navy/80" : "text-muted"}>Invoice total</dt>
            <dd className={`mt-1 font-semibold ${preview.net === preview.total ? "font-display text-2xl" : "text-navy"}`}>{rupees(preview.total)}</dd>
          </div>
          {preview.tdsAmount > 0 ? (
            <div className="rounded-md bg-card p-3 ring-1 ring-line">
              <dt className="text-muted">TDS {tds}%</dt>
              <dd className="mt-1 font-semibold text-navy">− {rupees(preview.tdsAmount)}</dd>
            </div>
          ) : null}
          {preview.retentionAmount > 0 ? (
            <div className="rounded-md bg-card p-3 ring-1 ring-line">
              <dt className="text-muted">Retention {retention}%</dt>
              <dd className="mt-1 font-semibold text-navy">− {rupees(preview.retentionAmount)}</dd>
            </div>
          ) : null}
          {preview.net !== preview.total ? (
            <div className="col-span-2 rounded-md bg-navy p-3 text-on-navy">
              <dt className="text-on-navy/80">Final amount</dt>
              <dd className="mt-1 font-display text-2xl font-semibold">{rupees(preview.net)}</dd>
            </div>
          ) : null}
        </dl>
      ) : null}
      {upi.includes("@") ? <PayQr upi={upi} amount={preview.net} note={number || "Nirmata Group"} /> : null}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <label className="text-sm font-semibold text-navy">
          Record status
          <select
            className={`${fieldClass} ml-2 inline-block w-auto`}
            value={status}
            onChange={(event) => setStatus(event.target.value as "unpaid" | "paid")}
          >
            <option value="unpaid">Unpaid</option>
            <option value="paid">Paid</option>
          </select>
        </label>
        <button type="button" onClick={() => void issue()} className="rounded-md bg-navy px-4 py-2.5 text-sm font-semibold text-on-navy">
          {editing ? "Update invoice" : "Issue GST invoice"}
        </button>
        <button type="button" onClick={clearForm} className="rounded-md border border-navy px-4 py-2.5 text-sm font-semibold text-navy">
          New invoice
        </button>
      </div>
      {notice ? <p className="mt-3 text-sm text-navy">{notice}</p> : null}

      <div className="mt-8 border-t border-line pt-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h4 className="font-display text-xl font-semibold text-navy">Invoice register</h4>
            <p className="mt-1 text-sm text-muted">Outstanding {rupees(outstanding)}</p>
          </div>
          <input
            className={`${fieldClass} max-w-xs`}
            placeholder="Search client or invoice no."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Search invoices"
          />
        </div>
        {shown.length === 0 ? (
          <p className="mt-4 text-sm text-muted">No invoices in this register yet.</p>
        ) : (
          <ul className="mt-4 grid gap-2">
            {shown.map((record) => {
              const math = totals(record);
              return (
                <li key={record.id} className="flex flex-col gap-2 rounded-md border border-line bg-card px-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-semibold text-navy">
                      {record.number} · {record.client}
                    </p>
                    <p className="text-xs text-muted">
                      {record.date.split("-").reverse().join("-")} · {rupees(math.total)} · {record.status === "paid" ? "Paid" : "Unpaid"}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-3 text-sm font-semibold text-navy">
                    <button type="button" onClick={() => loadInvoice(record)}>
                      Open
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void buildInvoicePdf({ ...record, notes: termsText(record.notes) }).then((blob) => download(blob, `${record.number.replaceAll("/", "-")}.pdf`));
                      }}
                    >
                      PDF
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setRecords((current) =>
                          current.map((item) =>
                            item.id === record.id ? { ...item, status: item.status === "paid" ? "unpaid" : "paid" } : item,
                          ),
                        )
                      }
                    >
                      {record.status === "paid" ? "Mark unpaid" : "Mark paid"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setRecords((current) => current.filter((item) => item.id !== record.id))}
                    >
                      Delete
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

function PayQr({ upi, amount, note }: { upi: string; amount: number; note: string }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    const params = new URLSearchParams({
      pa: upi.trim(),
      pn: "Nirmata Group",
      am: (Number.isFinite(amount) ? amount : 0).toFixed(2),
      cu: "INR",
      tn: note,
    });
    QRCode.toDataURL(`upi://pay?${params.toString()}`, { margin: 1, width: 220, errorCorrectionLevel: "M" })
      .then(setSrc)
      .catch(() => setSrc(""));
  }, [upi, amount, note]);
  if (!src) return null;
  return (
    <div className="mt-4 flex items-center gap-3">
      <img src={src} alt="UPI payment QR" className="h-28 w-28 rounded-md border border-line bg-white" />
      <p className="text-sm text-navy">
        <span className="font-semibold">Pay using UPI</span>
        <span className="mt-1 block text-muted">Printed on the invoice for {upi.trim()}.</span>
      </p>
    </div>
  );
}
