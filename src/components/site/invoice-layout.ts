import { jsPDF } from "jspdf";
import QRCode from "qrcode";

const SELLER_LINES = ["Sy. No. 283/2, Ground Floor, H. No. 1328,", "Sambra Airport Main Road, Mutaga Post,", "Belagavi – 590016."];
const SIGNATORY = "Nandan Talwar";

type Line = { description: string; hsn: string; qty: string; unit: string; rate: string };

export type PdfInvoice = {
  number: string;
  date: string;
  dueDate?: string;
  client: string;
  gstin: string;
  address: string;
  place: string;
  supply: "intra" | "inter";
  gstMode: "excluded" | "included";
  rate: number;
  tds?: number;
  retention?: number;
  notes: string;
  bankName: string;
  branch: string;
  account: string;
  ifsc: string;
  upi: string;
  lines: Line[];
};

function round2(value: number) {
  return Math.round(value * 100) / 100;
}

function plusDays(iso: string, days: number) {
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return "";
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function lineAmount(line: Line) {
  const qty = Number(line.qty);
  const rate = Number(line.rate);
  if (!line.description.trim() || !Number.isFinite(qty) || qty <= 0 || !Number.isFinite(rate) || rate < 0) return null;
  return round2(qty * rate);
}

function totals(invoice: PdfInvoice) {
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
  return {
    rows,
    taxable: round2(rows.reduce((sum, row) => sum + row.amount, 0)),
    tax: round2(rows.reduce((sum, row) => sum + row.tax, 0)),
    total: round2(rows.reduce((sum, row) => sum + row.total, 0)),
  };
}

const BELOW_TWENTY = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function words(value: number): string {
  if (value < 20) return BELOW_TWENTY[value];
  if (value < 100) {
    const one = value % 10;
    return one ? `${TENS[Math.floor(value / 10)]} ${BELOW_TWENTY[one]}` : TENS[Math.floor(value / 10)];
  }
  if (value < 1000) {
    const rest = value % 100;
    return rest ? `${BELOW_TWENTY[Math.floor(value / 100)]} Hundred ${words(rest)}` : `${BELOW_TWENTY[Math.floor(value / 100)]} Hundred`;
  }
  const crore = Math.floor(value / 10000000);
  const lakh = Math.floor((value % 10000000) / 100000);
  const thousand = Math.floor((value % 100000) / 1000);
  const rest = value % 1000;
  return [
    crore ? `${words(crore)} Crore` : "",
    lakh ? `${words(lakh)} Lakh` : "",
    thousand ? `${words(thousand)} Thousand` : "",
    rest ? words(rest) : "",
  ]
    .filter(Boolean)
    .join(" ");
}

const SLATE: [number, number, number] = [100, 116, 139];
const HAIR: [number, number, number] = [203, 213, 225];
const SOFT: [number, number, number] = [241, 245, 249];
const BLUE: [number, number, number] = [29, 78, 216];

const L = 12;
const W = 186;
const R = L + W;
const MM = 0.352778;

function rs(value: number) {
  return `Rs. ${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function dmy(iso: string) {
  const [year, month, day] = iso.split("-");
  if (!year || !month || !day) return iso || "—";
  return `${day}-${month}-${year}`;
}

function inrWords(value: number) {
  const rupee = Math.floor(value + 1e-6);
  const paise = Math.round((value - rupee) * 100);
  const body = paise ? `${words(rupee)} and ${words(paise)} Paise` : words(rupee);
  return `INR ${body} Rupees Only`;
}

async function imageData(path: string) {
  try {
    const response = await fetch(path);
    if (!response.ok) return "";
    const bytes = new Uint8Array(await response.arrayBuffer());
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    const kind = path.endsWith(".png") ? "png" : "jpeg";
    return `data:image/${kind};base64,${btoa(binary)}`;
  } catch {
    return "";
  }
}

export async function buildInvoicePdf(invoice: PdfInvoice) {
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const math = totals(invoice);
  const intra = invoice.supply === "intra";
  const cgst = Math.round((math.tax / 2) * 100) / 100;
  const sgst = Math.round((math.tax - cgst) * 100) / 100;
  const due = invoice.dueDate || plusDays(invoice.date, 15);
  const [header, sign] = await Promise.all([imageData("/brand/header.png"), imageData("/brand/sign.jpg")]);
  const tdsAmount = round2((math.taxable * Math.min(Math.max(Number(invoice.tds) || 0, 0), 100)) / 100);
  const retentionAmount = round2((math.taxable * Math.min(Math.max(Number(invoice.retention) || 0, 0), 100)) / 100);
  const net = round2(Math.max(0, math.total - tdsAmount - retentionAmount));
  const qr = invoice.upi.includes("@")
    ? await QRCode.toDataURL(
        `upi://pay?${new URLSearchParams({
          pa: invoice.upi.trim(),
          pn: "Nirmata Group",
          am: net.toFixed(2),
          cu: "INR",
          tn: invoice.number || "Invoice",
        }).toString()}`,
        { margin: 1, width: 220, errorCorrectionLevel: "M" },
      )
    : "";

  const stroke = () => {
    pdf.setDrawColor(SLATE[0], SLATE[1], SLATE[2]);
    pdf.setLineWidth(0.25);
  };
  const hair = () => {
    pdf.setDrawColor(HAIR[0], HAIR[1], HAIR[2]);
    pdf.setLineWidth(0.14);
  };
  const wrap = (text: string, width: number, size = 8, bold = false) => {
    pdf.setFont("helvetica", bold ? "bold" : "normal");
    pdf.setFontSize(size);
    return pdf.splitTextToSize(text || "—", width) as string[];
  };

  let y = 8;
  if (header) {
    const headerH = W * (130 / 2132);
    pdf.addImage(header, "PNG", L, y, W, headerH);
    y += headerH + 2;
  }
  const titleH = 28.35 * MM;
  const mid = L + 311.811 * MM;
  stroke();
  pdf.rect(L, y, W, titleH);
  pdf.line(mid, y, mid, y + titleH);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(14);
  pdf.setTextColor(BLUE[0], BLUE[1], BLUE[2]);
  pdf.text("TAX INVOICE", L + (mid - L) / 2, y + 6.6, { align: "center" });
  pdf.setTextColor(0, 0, 0);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8);
  pdf.text("ORIGINAL FOR RECIPIENT", mid + (R - mid) / 2, y + 6.2, { align: "center" });
  y += titleH;

  const metaH = 14;
  pdf.setFillColor(SOFT[0], SOFT[1], SOFT[2]);
  pdf.rect(L, y, W, metaH, "F");
  stroke();
  pdf.rect(L, y, W, metaH);
  const metaCols = [L, L + 46, L + 92, L + 138, R];
  const metaCells = [
    ["Invoice #", invoice.number || "—"],
    ["Invoice Date", dmy(invoice.date)],
    ["Place of Supply", invoice.place || "—"],
    ["Due Date", due ? dmy(due) : "—"],
  ];
  metaCells.forEach((cell, index) => {
    if (index > 0) pdf.line(metaCols[index], y, metaCols[index], y + metaH);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(7);
    pdf.text(cell[0], metaCols[index] + 2, y + 5);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.text(cell[1], metaCols[index] + 2, y + 10);
  });
  y += metaH;

  const addressLines = wrap(invoice.address || "—", 96, 8);
  const placeLine = invoice.place || "";
  const custCount = 4 + addressLines.length + (placeLine ? 1 : 0);
  const custH = Math.max(32, 8 + custCount * 3.9);
  stroke();
  pdf.rect(L, y, W, custH);
  pdf.line(mid, y, mid, y + custH);
  let cy = y + 5.5;
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8);
  pdf.text("Customer Details", L + 2, cy);
  cy += 4.2;
  wrap(invoice.client || "—", 100, 8, true).forEach((line) => {
    pdf.setFont("helvetica", "bold");
    pdf.text(line, L + 2, cy);
    cy += 3.9;
  });
  pdf.setFont("helvetica", "bold");
  pdf.text("GSTIN:", L + 2, cy);
  pdf.setFont("helvetica", "normal");
  pdf.text(` ${invoice.gstin || "—"}`, L + 2 + pdf.getTextWidth("GSTIN:"), cy);
  cy += 3.9;
  pdf.setFont("helvetica", "bold");
  pdf.text("Billing Address:", L + 2, cy);
  cy += 3.9;
  pdf.setFont("helvetica", "normal");
  addressLines.forEach((line) => {
    pdf.text(line, L + 2, cy);
    cy += 3.9;
  });
  if (placeLine) pdf.text(placeLine, L + 2, cy);

  let dy = y + 5.5;
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8);
  pdf.text("Dispatch From", mid + 2, dy);
  dy += 4.2;
  pdf.setFont("helvetica", "normal");
  ["Nirmata Group", ...SELLER_LINES].forEach((line) => {
    pdf.text(line, mid + 2, dy);
    dy += 3.9;
  });
  y += custH;

  const edges = [0, 7, 47, 63, 86, 99, 122, 133, 156, 186].map((value) => L + value);
  const heads = ["#", "Item", "HSN/SAC", "Rate / Item", "Qty", "Taxable Value", "Tax (%)", "Tax Amount", "Amount"];
  const headH = 8.5;
  pdf.setFillColor(SOFT[0], SOFT[1], SOFT[2]);
  pdf.rect(L, y, W, headH, "F");
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(7);
  pdf.setTextColor(0, 0, 0);
  heads.forEach((label, index) => pdf.text(label, edges[index] + 1.2, y + 5.2));
  y += headH;

  math.rows.forEach((row, index) => {
    const nameWidth = edges[2] - edges[1] - 2.4;
    const name = wrap(row.line.description, nameWidth, 8, true);
    const extra = invoice.gstMode === "included" ? 3.2 : 0;
    const rowH = Math.max(10, 4 + name.length * 3.6 + extra);
    if (y + rowH > 270) {
      pdf.addPage();
      y = 12;
    }
    stroke();
    pdf.rect(L, y, W, rowH);
    edges.slice(1, -1).forEach((edge) => pdf.line(edge, y, edge, y + rowH));
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.text(String(index + 1), edges[0] + 1.4, y + 5);
    pdf.setFont("helvetica", "bold");
    name.forEach((line, lineIndex) => pdf.text(line, edges[1] + 1.2, y + 4.6 + lineIndex * 3.6));
    if (invoice.gstMode === "included") {
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(6.5);
      pdf.setTextColor(SLATE[0], SLATE[1], SLATE[2]);
      pdf.text("(incl. GST)", edges[1] + 1.2, y + 4.6 + name.length * 3.6);
      pdf.setTextColor(0, 0, 0);
    }
    const cells = [
      row.line.hsn || "—",
      rs(Number(row.line.rate) || 0),
      `${row.line.qty} ${row.line.unit}`.trim(),
      rs(row.amount),
      `${invoice.rate}%`,
      rs(row.tax),
      rs(row.total),
    ];
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7.5);
    cells.forEach((value, cell) => {
      const left = edges[cell + 2] + 1;
      const width = edges[cell + 3] - edges[cell + 2] - 2;
      pdf.text(value, cell === 0 || cell === 2 || cell === 4 ? left : left + width, y + rowH / 2 + 1, {
        align: cell === 0 || cell === 2 || cell === 4 ? "left" : "right",
      });
    });
    y += rowH;
  });
  stroke();
  pdf.line(L, y, R, y);

  const summary = intra
    ? [
        ["Taxable Amount", rs(math.taxable)],
        [`CGST (${invoice.rate / 2}%)`, rs(cgst)],
        [`SGST (${invoice.rate / 2}%)`, rs(sgst)],
        ["TOTAL", rs(math.total)],
        ...(tdsAmount > 0 ? [[`Less TDS (${invoice.tds}%)`, rs(tdsAmount)]] : []),
        ...(retentionAmount > 0 ? [[`Less Retention (${invoice.retention}%)`, rs(retentionAmount)]] : []),
        ...(net !== math.total ? [["Net payable", rs(net)]] : []),
      ]
    : [
        ["Taxable Amount", rs(math.taxable)],
        [`IGST (${invoice.rate}%)`, rs(math.tax)],
        ["TOTAL", rs(math.total)],
        ...(tdsAmount > 0 ? [[`Less TDS (${invoice.tds}%)`, rs(tdsAmount)]] : []),
        ...(retentionAmount > 0 ? [[`Less Retention (${invoice.retention}%)`, rs(retentionAmount)]] : []),
        ...(net !== math.total ? [["Net payable", rs(net)]] : []),
      ];
  const sumH = 7 * summary.length + 6;
  const split = L + 116;
  stroke();
  pdf.rect(L, y, W, sumH);
  pdf.line(split, y, split, y + sumH);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8);
  pdf.text(net === math.total ? "Amount in words:" : "Net payable in words:", L + 2, y + 6);
  pdf.setFont("helvetica", "normal");
  wrap(inrWords(net), 108, 8).forEach((line, index) => pdf.text(line, L + 2, y + 11 + index * 3.8));
  summary.forEach((row, index) => {
    const line = y + 6 + index * 7;
    const last = index === summary.length - 1;
    if (last) {
      pdf.setFillColor(SOFT[0], SOFT[1], SOFT[2]);
      pdf.rect(split + 0.2, line - 4.2, R - split - 0.4, 7.4, "F");
    }
    hair();
    if (index > 0) pdf.line(split, line - 4.6, R, line - 4.6);
    pdf.setFont("helvetica", last ? "bold" : "normal");
    pdf.setFontSize(8);
    pdf.text(row[0], split + (last ? 22 : 12), line);
    pdf.text(row[1], R - 2, line, { align: "right" });
  });
  y += sumH;

  const taxHeads = ["HSN/SAC", "Taxable Value", "CGST Rate", "CGST Amt", "SGST Rate", "SGST Amt", "IGST Rate", "IGST Amt", "Total Tax"];
  const taxEdges = [0, 22, 50, 68, 90, 108, 130, 148, 170, 186].map((value) => L + value);
  const grouped = new Map<string, { hsn: string; taxable: number; tax: number }>();
  math.rows.forEach((row) => {
    const key = row.line.hsn || "—";
    const current = grouped.get(key) ?? { hsn: key, taxable: 0, tax: 0 };
    current.taxable += row.amount;
    current.tax += row.tax;
    grouped.set(key, current);
  });
  const taxRows = grouped.size ? [...grouped.values()] : [{ hsn: "—", taxable: 0, tax: 0 }];
  const taxHeadH = 7;
  const taxRowH = 7;
  const taxH = taxHeadH + taxRows.length * taxRowH;
  pdf.setFillColor(SOFT[0], SOFT[1], SOFT[2]);
  pdf.rect(L, y, W, taxHeadH, "F");
  stroke();
  pdf.rect(L, y, W, taxH);
  hair();
  pdf.line(L, y + taxHeadH, R, y + taxHeadH);
  taxEdges.slice(1, -1).forEach((edge) => pdf.line(edge, y, edge, y + taxH));
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(6.5);
  taxHeads.forEach((label, index) => pdf.text(label, taxEdges[index] + 1, y + 4.6));
  taxRows.forEach((row, index) => {
    const half = Math.round((row.tax / 2) * 100) / 100;
    const values = intra
      ? [row.hsn, rs(row.taxable), `${invoice.rate / 2}%`, rs(half), `${invoice.rate / 2}%`, rs(Math.round((row.tax - half) * 100) / 100), "—", rs(0), rs(row.tax)]
      : [row.hsn, rs(row.taxable), "—", rs(0), "—", rs(0), `${invoice.rate}%`, rs(row.tax), rs(row.tax)];
    const line = y + taxHeadH + index * taxRowH + 4.6;
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(6.5);
    values.forEach((value, cell) => pdf.text(value, taxEdges[cell] + 1, line));
  });
  y += taxH;

  const bankH = 36;
  stroke();
  pdf.rect(L, y, W, bankH);
  const bankA = L + 88;
  const bankB = L + 132;
  pdf.line(bankA, y, bankA, y + bankH);
  pdf.line(bankB, y, bankB, y + bankH);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8);
  pdf.text("Bank Details", L + 2, y + 6);
  const bankRows = [
    ["Bank: ", invoice.bankName || "—"],
    ["Account #: ", invoice.account || "—"],
    ["IFSC: ", invoice.ifsc || "—"],
    ["Branch: ", invoice.branch || "—"],
  ];
  bankRows.forEach((row, index) => {
    const line = y + 12 + index * 4.4;
    pdf.setFont("helvetica", "normal");
    pdf.text(row[0], L + 2, line);
    const labelWidth = pdf.getTextWidth(row[0]);
    pdf.setFont("helvetica", "bold");
    pdf.text(row[1], L + 2 + labelWidth, line);
  });
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8);
  pdf.text("Pay using UPI", bankA + (bankB - bankA) / 2, y + 6, { align: "center" });
  if (qr) pdf.addImage(qr, "PNG", bankA + 8, y + 8, 22, 22);
  pdf.text("For Nirmata Group", bankB + 3, y + 6);
  if (sign) pdf.addImage(sign, "JPEG", bankB + 8, y + 8, 28, 18);
  pdf.setFont("helvetica", "normal");
  pdf.text(SIGNATORY, bankB + 3, y + 32);
  y += bankH;

  const termSource = (invoice.notes || "")
    .split("\n")
    .map((part) => part.trim())
    .filter(Boolean);
  const termLines = termSource.flatMap((part) => wrap(part, 70, 7.5));
  const noteH = Math.max(28, 10 + termLines.length * 3.5);
  if (y + noteH > 280) {
    pdf.addPage();
    y = 12;
  }
  stroke();
  pdf.rect(L, y, W, noteH);
  pdf.line(mid, y, mid, y + noteH);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(7.5);
  pdf.text("Notes", L + 2, y + 5);
  pdf.setFont("helvetica", "normal");
  pdf.text("Thank you for your business!", L + 2, y + 10);
  pdf.setFont("helvetica", "bold");
  pdf.text("Terms and Conditions", mid + 2, y + 5);
  pdf.setFont("helvetica", "normal");
  termLines.forEach((line, index) => pdf.text(line, mid + 2, y + 10 + index * 3.5));
  y += noteH;

  const signH = 12;
  stroke();
  pdf.rect(L, y, W, signH);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8);
  pdf.text("Receiver's Signature", L + 2, y + 9);

  return pdf.output("blob") as Blob;
}
