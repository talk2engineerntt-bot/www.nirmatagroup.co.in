import { useEffect, useState } from "react";
import { Document, Header, ImageRun, Packer, Paragraph, TextRun } from "docx";
import { jsPDF } from "jspdf";
import { draftLetter, type LetterDraft } from "@/lib/letter";

type Plate = { dataUrl: string; width: number; height: number };
type LetterRecord = { id: string; createdAt: string; prompt: string; letter: LetterDraft };
type Book = { header: Plate | null; offices: [string, string]; records: LetterRecord[] };

const STORE = "nirmata.letters.v1";
const OFFICES: [string, string] = [
  "Head Office: #551, 1st Floor, 7th Main Road, Rajiv Gandhi Nagar, 2nd Phase, NTI Layout, Vidyaranyapura Post, Bengaluru – 560097.",
  "Branch Office: Sy. No. 283/2, Ground Floor, H. No. 1328, Sambra Airport Main Road, Mutaga Post, Belagavi – 590016.",
];
const RULE = "#9bbb59";

const emptyLetter = (): LetterDraft => ({
  reference: "",
  date: "",
  to: "",
  subject: "",
  references: "",
  salutation: "Respected Sir,",
  body: "",
  closing: "Thanking you,\nYours faithfully,",
  firm: "For VISTAR AEC CONSULTANTS LLP",
  signatory: "Authorized Signatory",
  designation: "",
  enclosures: "",
  copies: "",
});

function completeLetter(value: Partial<LetterDraft> | undefined): LetterDraft {
  return { ...emptyLetter(), ...(value ?? {}) };
}

function loadBook(): Book {
  try {
    const raw = localStorage.getItem(STORE);
    if (!raw) return { header: null, offices: OFFICES, records: [] };
    const parsed = JSON.parse(raw) as Partial<Book> & { records?: { letter?: Partial<LetterDraft> }[] };
    return {
      header: parsed.header?.dataUrl ? parsed.header : null,
      offices: parsed.offices?.length === 2 ? parsed.offices : OFFICES,
      records: Array.isArray(parsed.records)
        ? parsed.records.slice(0, 40).map((record) => ({
            ...(record as LetterRecord),
            letter: completeLetter(record.letter),
          }))
        : [],
    };
  } catch {
    return { header: null, offices: OFFICES, records: [] };
  }
}

function saveBook(book: Book) {
  const slim = { ...book, records: book.records.slice(0, 40) };
  localStorage.setItem(STORE, JSON.stringify(slim));
}

async function fitImage(file: File): Promise<Plate> {
  const bitmap = await createImageBitmap(file);
  const width = Math.min(1400, bitmap.width);
  const height = Math.round(bitmap.height * (width / bitmap.width));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not read that image.");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  let quality = 0.86;
  let dataUrl = canvas.toDataURL("image/jpeg", quality);
  while (dataUrl.length > 700_000 && quality > 0.5) {
    quality -= 0.12;
    dataUrl = canvas.toDataURL("image/jpeg", quality);
  }
  return { dataUrl, width, height };
}

function dataBytes(dataUrl: string) {
  const binary = atob(dataUrl.split(",")[1] ?? "");
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

function fileName(letter: LetterDraft, ext: string) {
  const slug = (letter.subject || "letter")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  return `${slug || "letter"}.${ext}`;
}

let fontsReady: Promise<void> | null = null;
function ensureFonts() {
  fontsReady ??= (async () => {
    const regular = new FontFace("OfficeLetter", "url(/fonts/NotoSansKannada-Regular.ttf)", { weight: "400" });
    const bold = new FontFace("OfficeLetter", "url(/fonts/NotoSansKannada-Bold.ttf)", { weight: "700" });
    const loaded = await Promise.all([regular.load(), bold.load()]);
    loaded.forEach((face) => document.fonts.add(face));
  })();
  return fontsReady;
}

function loadMark(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not load the letterhead."));
    image.src = src;
  });
}

function plain(value: string, label: string) {
  return value.replace(new RegExp(`^${label}\\.?\\s*`, "i"), "").trim();
}

async function buildPdf(letter: LetterDraft, logo: Plate | null, offices: [string, string]) {
  await ensureFonts();
  const [seal, sign, fallbackLogo] = await Promise.all([
    loadMark("/brand/vistar-seal.png"),
    loadMark("/brand/vistar-sign.png"),
    logo ? Promise.resolve(null) : loadMark("/brand/vistar-logo.png"),
  ]);
  const logoImage = logo ? await loadMark(logo.dataUrl) : fallbackLogo;
  const W = 1240;
  const H = 1754;
  const mm = (value: number) => (value / 210) * W;
  const left = mm(16);
  const right = W - mm(16);
  const width = right - left;
  const footerTop = H - mm(42);
  const font = (size: number, bold = false) => `${bold ? 700 : 400} ${size}px OfficeLetter`;
  const bodySize = mm(3.7);
  const lead = mm(5.15);

  type Item = { h: number; draw: (ctx: CanvasRenderingContext2D, y: number) => void };
  const items: Item[] = [];
  const measure = document.createElement("canvas").getContext("2d");
  if (!measure) throw new Error("Could not prepare the letter.");

  function wrap(text: string, max: number, size: number, bold = false) {
    measure!.font = font(size, bold);
    const words = text.split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let line = "";
    words.forEach((word) => {
      const next = line ? `${line} ${word}` : word;
      if (measure!.measureText(next).width > max && line) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    });
    if (line) lines.push(line);
    return lines.length ? lines : [""];
  }

  function block(lines: string[], size: number, bold: boolean, gapAfter = mm(1.4), indent = 0): Item {
    const h = lines.length * lead + gapAfter;
    return {
      h,
      draw(ctx, y) {
        ctx.fillStyle = "#1a1a1a";
        ctx.font = font(size, bold);
        ctx.textBaseline = "top";
        lines.forEach((line, index) => ctx.fillText(line, left + (index ? indent : 0), y + index * lead));
      },
    };
  }

  function paragraph(text: string, size = bodySize, bold = false, gapAfter = mm(2.2)) {
    text.split(/\n/).forEach((raw) => {
      const line = raw.trim();
      if (!line) {
        items.push({ h: mm(1.6), draw() {} });
        return;
      }
      const numbered = line.match(/^(\d+)\.\s+(.*)$/);
      if (numbered) {
        const label = `${numbered[1]}.`;
        measure!.font = font(size, bold);
        const labelWidth = Math.max(mm(7), measure!.measureText(`${label} `).width);
        const lines = wrap(numbered[2], width - labelWidth, size, bold);
        items.push({
          h: lines.length * lead + mm(0.8),
          draw(ctx, y) {
            ctx.fillStyle = "#1a1a1a";
            ctx.font = font(size, bold);
            ctx.textBaseline = "top";
            ctx.fillText(label, left, y);
            lines.forEach((row, index) => ctx.fillText(row, left + labelWidth, y + index * lead));
          },
        });
        return;
      }
      items.push(block(wrap(line, width, size, bold), size, bold, gapAfter));
    });
  }

  const ref = plain(letter.reference, "Ref\\. No");
  const date = plain(letter.date, "Date");
  items.push({
    h: lead + mm(3),
    draw(ctx, y) {
      ctx.fillStyle = "#1a1a1a";
      ctx.textBaseline = "top";
      ctx.font = font(bodySize, true);
      const refLabel = "Ref. No.: ";
      ctx.fillText(refLabel, left, y);
      ctx.font = font(bodySize);
      ctx.fillText(ref, left + ctx.measureText(refLabel).width, y);
      const dateLabel = "Date: ";
      ctx.font = font(bodySize, true);
      const dateValueWidth = (() => {
        ctx.font = font(bodySize);
        return ctx.measureText(date).width;
      })();
      ctx.font = font(bodySize, true);
      const dateLabelWidth = ctx.measureText(dateLabel).width;
      const dateX = right - dateLabelWidth - dateValueWidth;
      ctx.fillText(dateLabel, dateX, y);
      ctx.font = font(bodySize);
      ctx.fillText(date, dateX + dateLabelWidth, y);
    },
  });

  items.push(block(["To,"], bodySize, true, mm(0.4)));
  if (letter.to.trim()) paragraph(letter.to, bodySize, false, mm(2.6));
  if (letter.subject.trim()) {
    const label = "Subject: ";
    measure.font = font(bodySize, true);
    const labelWidth = measure.measureText(label).width;
    const lines = wrap(letter.subject.trim(), width - labelWidth, bodySize, true);
    items.push({
      h: lines.length * lead + mm(2.4),
      draw(ctx, y) {
        ctx.fillStyle = "#1a1a1a";
        ctx.font = font(bodySize, true);
        ctx.textBaseline = "top";
        ctx.fillText(label, left, y);
        lines.forEach((row, index) => ctx.fillText(row, left + (index ? 0 : labelWidth), y + index * lead));
      },
    });
  }
  if (letter.references.trim()) {
    items.push(block(["References:"], bodySize, true, mm(0.6)));
    paragraph(letter.references, bodySize, false, mm(2.2));
  }
  if (letter.salutation.trim()) paragraph(letter.salutation, bodySize, true, mm(2));
  if (letter.body.trim()) paragraph(letter.body, bodySize, false, mm(2.2));
  if (letter.closing.trim()) paragraph(letter.closing, bodySize, false, mm(2.4));
  if (letter.firm.trim()) paragraph(letter.firm, bodySize, true, mm(1.2));

  const sealH = mm(24);
  const sealW = sealH * (seal.width / seal.height);
  const signH = mm(16);
  const signW = signH * (sign.width / sign.height);
  items.push({
    h: sealH + mm(2),
    draw(ctx, y) {
      ctx.drawImage(seal, left, y, sealW, sealH);
      ctx.drawImage(sign, left + sealW * 0.45, y + mm(4), signW, signH);
    },
  });
  if (letter.signatory.trim()) paragraph(letter.signatory, bodySize, true, mm(0.4));
  if (letter.designation.trim()) paragraph(letter.designation, bodySize, false, mm(2.4));
  if (letter.enclosures.trim()) {
    items.push(block(["Enclosures:"], bodySize, true, mm(0.4)));
    paragraph(letter.enclosures, bodySize, false, mm(2));
  }
  if (letter.copies.trim()) {
    items.push(block(["Copy to:"], bodySize, true, mm(0.4)));
    paragraph(letter.copies, bodySize, false, mm(1));
  }

  const contentTop = mm(38);
  const pageHeight = footerTop - contentTop;
  const pages: Item[][] = [];
  let used = 0;
  let current: Item[] = [];
  items.forEach((item) => {
    if (current.length && used + item.h > pageHeight) {
      pages.push(current);
      current = [];
      used = 0;
    }
    current.push(item);
    used += item.h;
  });
  if (current.length) pages.push(current);

  function paintHeader(ctx: CanvasRenderingContext2D) {
    if (logoImage) {
      const height = mm(16);
      const logoWidth = height * (logoImage.width / logoImage.height);
      ctx.drawImage(logoImage, right - logoWidth, mm(8), logoWidth, height);
    }
    ctx.strokeStyle = RULE;
    ctx.lineWidth = mm(0.7);
    ctx.beginPath();
    ctx.moveTo(left, mm(28));
    ctx.lineTo(right, mm(28));
    ctx.stroke();
  }

  function paintFooter(ctx: CanvasRenderingContext2D, page: number, total: number) {
    const y = H - mm(36);
    ctx.strokeStyle = RULE;
    ctx.lineWidth = mm(0.7);
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
    ctx.stroke();
    ctx.fillStyle = "#1a1a1a";
    ctx.textBaseline = "top";
    let lineY = y + mm(2.2);
    offices.forEach((office, index) => {
      ctx.font = font(mm(2.65));
      const lines = wrap(`${index + 1}. ${office}`, width, mm(2.65));
      lines.forEach((line) => {
        ctx.fillText(line, left, lineY);
        lineY += mm(4.2);
      });
    });
    ctx.font = font(mm(2.65), true);
    ctx.fillText(`Page ${page} of ${total}`, left, lineY + mm(1.6));
  }

  const pdf = new jsPDF({ unit: "mm", format: "a4", compress: true });
  pages.forEach((pageItems, index) => {
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);
    paintHeader(ctx);
    let y = contentTop;
    pageItems.forEach((item) => {
      item.draw(ctx, y);
      y += item.h;
    });
    paintFooter(ctx, index + 1, pages.length);
    if (index) pdf.addPage();
    pdf.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, 210, 297);
  });
  return pdf.output("blob");
}

async function buildWord(letter: LetterDraft, logo: Plate | null) {
  const line = (text: string, bold = false) =>
    new Paragraph({
      spacing: { after: 120 },
      children: [new TextRun({ text, bold, font: "Calibri", size: 22 })],
    });
  const rows = (text: string) => text.split("\n").filter((row) => row.trim()).map((row) => line(row.trim()));
  const doc = new Document({
    sections: [
      {
        headers: logo
          ? {
              default: new Header({
                children: [
                  new Paragraph({
                    children: [
                      new ImageRun({
                        type: "jpg",
                        data: dataBytes(logo.dataUrl),
                        transformation: { width: 180, height: Math.round(180 * (logo.height / logo.width)) },
                      }),
                    ],
                  }),
                ],
              }),
            }
          : undefined,
        children: [
          line(`Ref. No.: ${plain(letter.reference, "Ref\\. No")}          Date: ${plain(letter.date, "Date")}`),
          line("To,", true),
          ...rows(letter.to),
          line(`Subject: ${letter.subject}`, true),
          letter.references.trim() ? line("References:", true) : line(""),
          ...rows(letter.references),
          line(letter.salutation, true),
          ...rows(letter.body),
          ...rows(letter.closing),
          line(letter.firm, true),
          line(letter.signatory, true),
          ...rows(letter.designation),
          letter.enclosures.trim() ? line("Enclosures:", true) : line(""),
          ...rows(letter.enclosures),
          letter.copies.trim() ? line("Copy to:", true) : line(""),
          ...rows(letter.copies),
        ],
      },
    ],
  });
  return Packer.toBlob(doc);
}

const fieldClass = "mt-1.5 w-full rounded-md border border-line bg-card px-3 py-2.5 text-sm text-ink outline-none focus:border-navy";

export function LetterWriter() {
  const [book, setBook] = useState<Book>({ header: null, offices: OFFICES, records: [] });
  const [prompt, setPrompt] = useState("");
  const [letter, setLetter] = useState<LetterDraft>(emptyLetter);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  useEffect(() => {
    setBook(loadBook());
  }, []);

  function persist(next: Book) {
    setBook(next);
    saveBook(next);
  }

  async function onPlate(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setNote("Use a PNG or JPG for the logo.");
      return;
    }
    const plate = await fitImage(file);
    persist({ ...book, header: plate });
    setNote("Logo saved. It will appear at the top right of the next letters.");
  }

  async function write() {
    setBusy(true);
    setNote("");
    try {
      const examples = book.records.slice(0, 3).map((record) => `${record.letter.subject}. Request: ${record.prompt}`);
      const result = await draftLetter({
        data: {
          prompt,
          examples,
          today: new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }),
        },
      });
      if (!result.ok) {
        setNote(result.error);
        return;
      }
      const record: LetterRecord = {
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        prompt,
        letter: result.letter,
      };
      persist({ ...book, records: [record, ...book.records].slice(0, 40) });
      setLetter(completeLetter(result.letter));
      setActiveId(record.id);
      setNote("Letter drafted and kept in your records.");
    } catch (error) {
      setNote(error instanceof Error ? error.message : "Could not draft the letter.");
    } finally {
      setBusy(false);
    }
  }

  function update(patch: Partial<LetterDraft>) {
    const next = { ...letter, ...patch };
    setLetter(next);
    if (!activeId) return;
    setBook((current) => {
      const updated = {
        ...current,
        records: current.records.map((record) => (record.id === activeId ? { ...record, letter: next } : record)),
      };
      saveBook(updated);
      return updated;
    });
  }

  return (
    <div className="grid gap-4">
      <p className="text-sm leading-relaxed text-muted">
        The PDF follows the office letter: logo at the top right, reference and date, subject, references, signature and the two office addresses. Upload a logo only if you want to replace the one already used.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <PlateField label="Logo" plate={book.header} onFile={(file) => void onPlate(file)} />
        <label className="block text-sm font-semibold text-navy">
          Head office line
          <textarea
            className={`${fieldClass} min-h-16`}
            value={book.offices[0]}
            onChange={(event) => persist({ ...book, offices: [event.target.value, book.offices[1]] })}
          />
        </label>
        <label className="block text-sm font-semibold text-navy sm:col-span-2">
          Branch office line
          <textarea
            className={`${fieldClass} min-h-16`}
            value={book.offices[1]}
            onChange={(event) => persist({ ...book, offices: [book.offices[0], event.target.value] })}
          />
        </label>
      </div>
      <label className="block text-sm font-semibold text-navy">
        What should this letter say?
        <textarea
          className={`${fieldClass} min-h-28`}
          value={prompt}
          placeholder="Example: Write to the Executive Engineer, PWD Belagavi, submitting the weekly progress of the Savadatti temple work and asking for the next site inspection."
          onChange={(event) => setPrompt(event.target.value)}
        />
      </label>
      <button
        type="button"
        disabled={busy || prompt.trim().length < 8}
        onClick={() => void write()}
        className="w-fit rounded-md bg-navy px-4 py-2.5 text-sm font-semibold text-on-navy disabled:opacity-50"
      >
        {busy ? "Writing…" : "Write letter"}
      </button>
      {note ? <p className="text-sm text-navy">{note}</p> : null}
      {letter.body ? (
        <div className="grid gap-3 rounded-md border border-line bg-card p-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-semibold text-navy">
              Reference
              <input className={fieldClass} value={letter.reference} onChange={(event) => update({ reference: event.target.value })} />
            </label>
            <label className="text-sm font-semibold text-navy">
              Date
              <input className={fieldClass} value={letter.date} onChange={(event) => update({ date: event.target.value })} />
            </label>
          </div>
          <label className="text-sm font-semibold text-navy">
            To
            <textarea className={`${fieldClass} min-h-20`} value={letter.to} onChange={(event) => update({ to: event.target.value })} />
          </label>
          <label className="text-sm font-semibold text-navy">
            Subject
            <textarea className={`${fieldClass} min-h-16`} value={letter.subject} onChange={(event) => update({ subject: event.target.value })} />
          </label>
          <label className="text-sm font-semibold text-navy">
            References
            <textarea className={`${fieldClass} min-h-20`} value={letter.references} onChange={(event) => update({ references: event.target.value })} />
          </label>
          <label className="text-sm font-semibold text-navy">
            Salutation
            <input className={fieldClass} value={letter.salutation} onChange={(event) => update({ salutation: event.target.value })} />
          </label>
          <label className="text-sm font-semibold text-navy">
            Letter
            <textarea className={`${fieldClass} min-h-48`} value={letter.body} onChange={(event) => update({ body: event.target.value })} />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-semibold text-navy">
              Closing
              <textarea className={`${fieldClass} min-h-16`} value={letter.closing} onChange={(event) => update({ closing: event.target.value })} />
            </label>
            <label className="text-sm font-semibold text-navy">
              Firm
              <input className={fieldClass} value={letter.firm} onChange={(event) => update({ firm: event.target.value })} />
            </label>
          </div>
          <label className="text-sm font-semibold text-navy">
            Below the signature
            <textarea className={`${fieldClass} min-h-16`} value={[letter.signatory, letter.designation].filter(Boolean).join("\n")} onChange={(event) => {
              const [signatory, ...rest] = event.target.value.split("\n");
              update({ signatory, designation: rest.join("\n") });
            }} />
          </label>
          <label className="text-sm font-semibold text-navy">
            Enclosures
            <textarea className={`${fieldClass} min-h-14`} value={letter.enclosures} onChange={(event) => update({ enclosures: event.target.value })} />
          </label>
          <label className="text-sm font-semibold text-navy">
            Copy to
            <textarea className={`${fieldClass} min-h-20`} value={letter.copies} onChange={(event) => update({ copies: event.target.value })} />
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="rounded-md bg-navy px-4 py-2.5 text-sm font-semibold text-on-navy"
              onClick={() => void buildPdf(letter, book.header, book.offices).then((blob) => download(blob, fileName(letter, "pdf")))}
            >
              Download PDF
            </button>
            <button
              type="button"
              className="rounded-md border border-navy px-4 py-2.5 text-sm font-semibold text-navy"
              onClick={() => void buildWord(letter, book.header).then((blob) => download(blob, fileName(letter, "docx")))}
            >
              Download Word
            </button>
          </div>
        </div>
      ) : null}
      {book.records.length > 0 ? (
        <div>
          <h4 className="text-sm font-semibold text-navy">Earlier letters</h4>
          <ul className="mt-2 grid gap-2">
            {book.records.map((record) => (
              <li key={record.id}>
                <button
                  type="button"
                  onClick={() => {
                    setActiveId(record.id);
                    setPrompt(record.prompt);
                    setLetter(completeLetter(record.letter));
                    setNote("Opened an earlier letter. Change the note and write again, or download this one.");
                  }}
                  className="w-full rounded-md border border-line bg-card px-3 py-2 text-left"
                >
                  <span className="block text-sm font-semibold text-navy">{record.letter.subject || "Untitled letter"}</span>
                  <span className="mt-0.5 block text-xs text-muted">{record.prompt}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function PlateField({ label, plate, onFile }: { label: string; plate: Plate | null; onFile: (file: File | undefined) => void }) {
  return (
    <label className="block text-sm font-semibold text-navy">
      {label}
      <input
        type="file"
        accept="image/png,image/jpeg,.png,.jpg,.jpeg"
        className="mt-1.5 block w-full text-sm text-muted file:mr-3 file:rounded-md file:border-0 file:bg-navy file:px-3 file:py-2 file:text-sm file:font-semibold file:text-on-navy"
        onChange={(event) => onFile(event.target.files?.[0])}
      />
      {plate ? <img src={plate.dataUrl} alt="" className="mt-2 max-h-16 w-full rounded-md border border-line object-contain bg-white" /> : null}
    </label>
  );
}
