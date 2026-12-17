import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Calculator, Cloud, FileInput, FileOutput, FolderOpen, Images, PenLine, Receipt } from "lucide-react";
import { Document, Packer, Paragraph, TextRun } from "docx";
import { jsPDF } from "jspdf";
import mammoth from "mammoth";
import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { signIn } from "@/lib/auth/client";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { UserButton } from "@/lib/auth/gates";
import { deleteSavedFile, listSavedFiles, readSavedFile, saveFile } from "@/lib/files";
import { loadDrive, saveToDrive, type DriveView } from "@/lib/drive";
import { redirectToLoginIfRequired, useRefetchWhenConnectorReady } from "@/lib/app-data";
import { GstInvoices } from "@/components/site/gst-invoice";
import { LetterWriter } from "@/components/site/letter-writer";

GlobalWorkerOptions.workerSrc = workerUrl;

const RATES = [5, 18, 40] as const;

function rupees(value: number) {
  return value.toLocaleString("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 });
}

function round2(value: number) {
  return Math.round(value * 100) / 100;
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

function baseName(name: string) {
  return name.replace(/\.[^.]+$/, "") || "document";
}

async function wordToPdf(file: File) {
  let text = "";
  try {
    const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    text = result.value.trim();
  } catch {
    throw new Error("That file is not a readable Word document.");
  }
  if (!text) throw new Error("That Word file has no text to convert.");
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const lines = pdf.splitTextToSize(text, 180) as string[];
  let y = 20;
  pdf.setFont("times", "normal");
  pdf.setFontSize(12);
  for (const line of lines) {
    if (y > 285) {
      pdf.addPage();
      y = 20;
    }
    pdf.text(line, 15, y);
    y += 6;
  }
  return { blob: pdf.output("blob") as Blob, name: `${baseName(file.name)}.pdf` };
}

async function pdfToWord(file: File) {
  const pdf = await getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const children: Paragraph[] = [];
  for (let pageNo = 1; pageNo <= pdf.numPages; pageNo += 1) {
    const page = await pdf.getPage(pageNo);
    const content = await page.getTextContent();
    const rows = new Map<number, { x: number; str: string }[]>();
    for (const item of content.items) {
      if (!("str" in item) || !item.str.trim()) continue;
      const y = item.transform[5];
      const key = [...rows.keys()].find((row) => Math.abs(row - y) < 2) ?? y;
      const line = rows.get(key) ?? [];
      line.push({ x: item.transform[4], str: item.str });
      rows.set(key, line);
    }
    const ordered = [...rows.entries()].sort((a, b) => b[0] - a[0]);
    for (const [, parts] of ordered) {
      const line = parts
        .sort((a, b) => a.x - b.x)
        .map((part) => part.str)
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      if (line) children.push(new Paragraph({ children: [new TextRun(line)] }));
    }
    if (pageNo < pdf.numPages) children.push(new Paragraph(""));
  }
  if (children.length === 0) {
    throw new Error("No text found. A scanned PDF cannot be turned into a Word file.");
  }
  const doc = new Document({ sections: [{ children }] });
  const blob = await Packer.toBlob(doc);
  return { blob, name: `${baseName(file.name)}.docx` };
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("That image could not be read."));
    image.src = src;
  });
}

async function imagesToPdf(files: File[]) {
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  for (let index = 0; index < files.length; index += 1) {
    if (index > 0) pdf.addPage();
    const image = await loadImage(URL.createObjectURL(files[index]));
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not prepare the image.");
    context.drawImage(image, 0, 0);
    const data = canvas.toDataURL("image/jpeg", 0.92);
    const pageW = 190;
    const pageH = 277;
    const scale = Math.min(pageW / image.width, pageH / image.height);
    const width = image.width * scale;
    const height = image.height * scale;
    pdf.addImage(data, "JPEG", (210 - width) / 2, (297 - height) / 2, width, height);
    URL.revokeObjectURL(image.src);
  }
  const name = files.length === 1 ? `${baseName(files[0].name)}.pdf` : "images.pdf";
  return { blob: pdf.output("blob") as Blob, name };
}

function blobToBase64(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? "").split(",")[1] ?? "");
    reader.onerror = () => reject(new Error("Could not read the file."));
    reader.readAsDataURL(blob);
  });
}

function isGmail(email: string | null | undefined) {
  const value = email?.toLowerCase() ?? "";
  return value.endsWith("@gmail.com") || value.endsWith("@googlemail.com");
}

function textBase64(text: string) {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fileAllowed(file: File, accept: string) {
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return accept.split(",").some((rule) => {
    const token = rule.trim().toLowerCase();
    if (!token) return false;
    if (token.startsWith(".")) return name.endsWith(token);
    if (token.endsWith("/*")) return type.startsWith(token.slice(0, -1));
    return type === token;
  });
}

const fieldClass =
  "w-full rounded-md border border-line bg-card px-3 py-2.5 text-base text-ink outline-none focus:border-navy";

type ReadyFile = { name: string; kind: string; data: string };
type ToolId = "invoice" | "gst" | "letter" | "word" | "pdf" | "image" | "files" | "drive";

const FILE_DROP: Partial<Record<ToolId, { accept: string; multiple?: boolean }>> = {
  word: { accept: ".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
  pdf: { accept: "application/pdf,.pdf" },
  image: { accept: "image/jpeg,image/png,.jpg,.jpeg,.png", multiple: true },
};

const TOOLS: { id: ToolId; label: string; detail: string; icon: typeof Calculator }[] = [
  { id: "invoice", label: "GST invoice", detail: "Raise a tax invoice and keep the register", icon: Receipt },
  { id: "letter", label: "A4 letter", detail: "Header, footer, prompt, PDF and Word", icon: PenLine },
  { id: "gst", label: "GST calculator", detail: "Add or remove GST", icon: Calculator },
  { id: "word", label: "Word to PDF", detail: "Drop a .docx file, or open and choose one", icon: FileInput },
  { id: "pdf", label: "PDF to Word", detail: "Drop a PDF, or open and choose one", icon: FileOutput },
  { id: "image", label: "Image to PDF", detail: "Drop JPG or PNG images", icon: Images },
  { id: "files", label: "Saved files", detail: "Files kept on your Gmail account", icon: FolderOpen },
  { id: "drive", label: "Google Drive", detail: "Save into the Nirmata Group folder", icon: Cloud },
];

export function EngineeringTools() {
  const [amount, setAmount] = useState("100000");
  const [rate, setRate] = useState(18);
  const [custom, setCustom] = useState(false);
  const [customRate, setCustomRate] = useState("12");
  const [mode, setMode] = useState<"add" | "remove">("add");
  const [supply, setSupply] = useState<"intra" | "inter">("intra");
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [ready, setReady] = useState<ReadyFile | null>(null);
  const [open, setOpen] = useState<ToolId | null>(null);
  const [dropId, setDropId] = useState<ToolId | null>(null);
  const close = useCallback(() => setOpen(null), []);

  const gst = useMemo(() => {
    const value = Number(amount);
    const percent = custom ? Number(customRate) : rate;
    if (!Number.isFinite(value) || value < 0 || !Number.isFinite(percent) || percent < 0 || percent > 100) {
      return null;
    }
    const taxable = mode === "add" ? value : value / (1 + percent / 100);
    const tax = mode === "add" ? (value * percent) / 100 : value - taxable;
    const total = taxable + tax;
    const half = tax / 2;
    return {
      taxable: round2(taxable),
      tax: round2(tax),
      half: round2(half),
      total: round2(total),
    };
  }, [amount, custom, customRate, mode, rate]);

  async function run(id: string, kind: string, task: () => Promise<{ blob: Blob; name: string }>) {
    setBusy(id);
    setMessage("");
    try {
      const result = await task();
      download(result.blob, result.name);
      setReady({ name: result.name, kind, data: await blobToBase64(result.blob) });
      setMessage("Downloaded. Sign in with Gmail to keep a copy in your account.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not convert that file.");
    } finally {
      setBusy(null);
    }
  }

  function dropOn(id: ToolId, list: File[]) {
    const spec = FILE_DROP[id];
    if (!spec) return;
    const allowed = list.filter((file) => fileAllowed(file, spec.accept));
    if (allowed.length === 0) return;
    setOpen(id);
    if (id === "word") void run("word", "Word to PDF", () => wordToPdf(allowed[0]));
    else if (id === "pdf") void run("pdf", "PDF to Word", () => pdfToWord(allowed[0]));
    else if (id === "image") void run("image", "Image to PDF", () => imagesToPdf(allowed));
  }

  return (
    <>
      <ul className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {TOOLS.map((tool) => {
          const drop = FILE_DROP[tool.id];
          return (
            <li key={tool.id}>
              <button
                type="button"
                onClick={() => setOpen(tool.id)}
                onDragEnter={
                  drop
                    ? (event) => {
                        event.preventDefault();
                        setDropId(tool.id);
                      }
                    : undefined
                }
                onDragOver={
                  drop
                    ? (event) => {
                        event.preventDefault();
                        event.dataTransfer.dropEffect = "copy";
                        setDropId(tool.id);
                      }
                    : undefined
                }
                onDragLeave={
                  drop
                    ? (event) => {
                        if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
                        setDropId((current) => (current === tool.id ? null : current));
                      }
                    : undefined
                }
                onDrop={
                  drop
                    ? (event) => {
                        event.preventDefault();
                        setDropId(null);
                        dropOn(tool.id, [...event.dataTransfer.files]);
                      }
                    : undefined
                }
                className={`flex h-full w-full flex-col items-center gap-2 rounded-lg border bg-paper px-3 py-5 text-center ${
                  dropId === tool.id ? "border-navy bg-navy/5" : "border-line hover:border-navy"
                }`}
              >
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-navy text-gold">
                  <tool.icon className="h-7 w-7" aria-hidden="true" />
                </span>
                <span className="text-sm font-semibold text-navy">{tool.label}</span>
                <span className="text-xs leading-snug text-muted">{dropId === tool.id ? "Drop to convert" : tool.detail}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {open === "invoice" ? (
        <ToolWindow title="GST invoice" onClose={close}>
          <GstInvoices onReady={setReady} />
        </ToolWindow>
      ) : null}
      {open === "letter" ? (
        <ToolWindow title="A4 letter" onClose={close}>
          <LetterWriter />
        </ToolWindow>
      ) : null}
      {open === "gst" ? (
        <ToolWindow title="GST calculator" onClose={close}>
          <p className="text-sm leading-relaxed text-muted">
            Add or remove GST. Same-state supply is split into CGST and SGST. Current main rates are 5%, 18% and 40%.
          </p>
          <div className="mt-5 grid gap-4">
            <label className="block text-sm font-semibold text-navy">
              Amount (₹)
              <input className={`${fieldClass} mt-1.5`} inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} />
            </label>
            <div>
              <p className="text-sm font-semibold text-navy">GST rate</p>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {RATES.map((item) => (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={!custom && rate === item}
                    onClick={() => {
                      setCustom(false);
                      setRate(item);
                    }}
                    className={`rounded-full px-3 py-2 text-sm font-semibold ${
                      !custom && rate === item ? "bg-navy text-on-navy" : "bg-card text-navy ring-1 ring-line"
                    }`}
                  >
                    {item}%
                  </button>
                ))}
                <button
                  type="button"
                  aria-pressed={custom}
                  onClick={() => setCustom(true)}
                  className={`rounded-full px-3 py-2 text-sm font-semibold ${
                    custom ? "bg-navy text-on-navy" : "bg-card text-navy ring-1 ring-line"
                  }`}
                >
                  Other
                </button>
              </div>
              {custom ? (
                <input
                  className={`${fieldClass} mt-2`}
                  inputMode="decimal"
                  aria-label="Custom GST rate"
                  value={customRate}
                  onChange={(event) => setCustomRate(event.target.value)}
                />
              ) : null}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm font-semibold text-navy">
                Calculation
                <select className={`${fieldClass} mt-1.5`} value={mode} onChange={(event) => setMode(event.target.value as "add" | "remove")}>
                  <option value="add">Add GST</option>
                  <option value="remove">GST included</option>
                </select>
              </label>
              <label className="block text-sm font-semibold text-navy">
                Supply
                <select className={`${fieldClass} mt-1.5`} value={supply} onChange={(event) => setSupply(event.target.value as "intra" | "inter")}>
                  <option value="intra">Same state (CGST + SGST)</option>
                  <option value="inter">Other state (IGST)</option>
                </select>
              </label>
            </div>
          </div>
          {gst ? (
            <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-md bg-card p-3 ring-1 ring-line">
                <dt className="text-muted">Taxable value</dt>
                <dd className="mt-1 font-semibold text-navy">{rupees(gst.taxable)}</dd>
              </div>
              <div className="rounded-md bg-card p-3 ring-1 ring-line">
                <dt className="text-muted">GST</dt>
                <dd className="mt-1 font-semibold text-navy">{rupees(gst.tax)}</dd>
              </div>
              {supply === "intra" ? (
                <>
                  <div className="rounded-md bg-card p-3 ring-1 ring-line">
                    <dt className="text-muted">CGST</dt>
                    <dd className="mt-1 font-semibold text-navy">{rupees(gst.half)}</dd>
                  </div>
                  <div className="rounded-md bg-card p-3 ring-1 ring-line">
                    <dt className="text-muted">SGST</dt>
                    <dd className="mt-1 font-semibold text-navy">{rupees(gst.half)}</dd>
                  </div>
                </>
              ) : (
                <div className="col-span-2 rounded-md bg-card p-3 ring-1 ring-line">
                  <dt className="text-muted">IGST</dt>
                  <dd className="mt-1 font-semibold text-navy">{rupees(gst.tax)}</dd>
                </div>
              )}
              <div className="col-span-2 rounded-md bg-navy p-3 text-on-navy">
                <dt className="text-on-navy/80">Total</dt>
                <dd className="mt-1 font-display text-2xl font-semibold">{rupees(gst.total)}</dd>
              </div>
            </dl>
          ) : (
            <p className="mt-5 text-sm text-mark">Enter an amount and a rate between 0 and 100.</p>
          )}
          {gst ? (
            <button
              type="button"
              className="mt-4 rounded-md border border-navy px-4 py-2.5 text-sm font-semibold text-navy"
              onClick={() => {
                const percent = custom ? customRate : String(rate);
                const text = [
                  "Nirmata Group GST estimate",
                  `Amount: ${amount}`,
                  `Rate: ${percent}%`,
                  `Mode: ${mode === "add" ? "Add GST" : "GST included"}`,
                  `Supply: ${supply === "intra" ? "CGST + SGST" : "IGST"}`,
                  `Taxable: ${gst.taxable}`,
                  `GST: ${gst.tax}`,
                  `Total: ${gst.total}`,
                ].join("\n");
                setReady({ name: `gst-${amount}.txt`, kind: "GST estimate", data: textBase64(text) });
                setMessage("Estimate is ready. Sign in with Gmail to save it.");
              }}
            >
              Save this estimate
            </button>
          ) : null}
          {message ? <p className="mt-3 text-sm text-navy">{message}</p> : null}
        </ToolWindow>
      ) : null}
      {open === "word" ? (
        <ToolWindow title="Word to PDF" onClose={close}>
          <Converter
            title="Word to PDF"
            detail="Drop a .docx file here, or choose one. Nothing is uploaded."
            accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            busy={busy === "word"}
            onFile={(file) => run("word", "Word to PDF", () => wordToPdf(file))}
          />
          {message ? <p className="mt-4 text-sm text-navy">{message}</p> : null}
        </ToolWindow>
      ) : null}
      {open === "pdf" ? (
        <ToolWindow title="PDF to Word" onClose={close}>
          <Converter
            title="PDF to Word"
            detail="Drop a PDF here, or choose one. A scanned PDF has no text to extract."
            accept="application/pdf,.pdf"
            busy={busy === "pdf"}
            onFile={(file) => run("pdf", "PDF to Word", () => pdfToWord(file))}
          />
          {message ? <p className="mt-4 text-sm text-navy">{message}</p> : null}
        </ToolWindow>
      ) : null}
      {open === "image" ? (
        <ToolWindow title="Image to PDF" onClose={close}>
          <Converter
            title="Image to PDF"
            detail="Drop one or more JPG or PNG images here."
            accept="image/jpeg,image/png,.jpg,.jpeg,.png"
            multiple
            busy={busy === "image"}
            onFiles={(files) => run("image", "Image to PDF", () => imagesToPdf(files))}
          />
          {message ? <p className="mt-4 text-sm text-navy">{message}</p> : null}
        </ToolWindow>
      ) : null}
      {open === "files" ? (
        <ToolWindow title="Saved files" onClose={close}>
          <AccountFiles file={ready} />
        </ToolWindow>
      ) : null}
      {open === "drive" ? (
        <ToolWindow title="Google Drive" onClose={close}>
          <DrivePanel file={ready} />
        </ToolWindow>
      ) : null}
    </>
  );
}

function ToolWindow({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-navy/50 p-2 sm:place-items-center sm:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg bg-paper shadow-2xl ring-1 ring-line"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex items-center justify-between gap-3 bg-navy px-4 py-3 text-on-navy">
          <h3 className="font-display text-lg font-semibold">{title}</h3>
          <button type="button" onClick={onClose} className="rounded-md px-3 py-1 text-sm font-semibold text-gold">
            Close
          </button>
        </header>
        <div className="overflow-y-auto p-4 sm:p-5">{children}</div>
      </div>
    </div>
  );
}

function Converter({
  title,
  detail,
  accept,
  busy,
  multiple,
  onFile,
  onFiles,
}: {
  title: string;
  detail: string;
  accept: string;
  busy: boolean;
  multiple?: boolean;
  onFile?: (file: File) => void;
  onFiles?: (files: File[]) => void;
}) {
  const [over, setOver] = useState(false);
  const [hint, setHint] = useState("");

  function take(list: File[]) {
    const allowed = list.filter((file) => fileAllowed(file, accept));
    if (allowed.length === 0) {
      setHint("That file is not the right type for this tool.");
      return;
    }
    setHint("");
    if (onFiles) onFiles(multiple ? allowed : allowed.slice(0, 1));
    else if (onFile) onFile(allowed[0]);
  }

  return (
    <div
      onDragEnter={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragOver={(event) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
        setOver(true);
      }}
      onDragLeave={(event) => {
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
        setOver(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        if (busy) return;
        take([...event.dataTransfer.files]);
      }}
      className={`rounded-md border-2 border-dashed p-6 text-center ${over ? "border-navy bg-navy/5" : "border-line bg-card"}`}
    >
      <h4 className="font-semibold text-navy">{title}</h4>
      <p className="mt-1 text-sm text-muted">{detail}</p>
      <p className="mt-3 text-sm font-semibold text-navy">{over ? "Drop to convert" : "Drop the file here"}</p>
      <label className="mt-4 inline-flex cursor-pointer items-center justify-center rounded-md bg-navy px-4 py-2.5 text-sm font-semibold text-on-navy">
        {busy ? "Converting…" : multiple ? "Choose files" : "Choose file"}
        <input
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={busy}
          className="sr-only"
          onChange={(event) => {
            take([...(event.target.files ?? [])]);
            event.target.value = "";
          }}
        />
      </label>
      {hint ? <p className="mt-3 text-sm text-mark">{hint}</p> : null}
    </div>
  );
}

function formatMb(bytes: number) {
  return `${(bytes / (1024 * 1024)).toLocaleString("en-IN", { maximumFractionDigits: 1 })} MB`;
}

function AccountFiles({ file }: { file: ReadyFile | null }) {
  const { user, isPending } = useCurrentUserState();
  const gmail = isGmail(user?.primaryEmail);
  const [saved, setSaved] = useState<{ files: { id: string; name: string; kind: string; bytes: number }[]; used: number; quota: number }>({
    files: [],
    used: 0,
    quota: 200 * 1024 * 1024,
  });
  const [status, setStatus] = useState("");
  const userId = user?.id;
  const skip = !userId || user?.isDevFallback || !gmail;

  function refresh() {
    return listSavedFiles().then(setSaved);
  }

  useEffect(() => {
    if (skip || !userId) return;
    refresh().catch(() => setSaved((current) => ({ ...current, files: [] })));
  }, [skip, userId]);

  if (isPending) {
    return <section className="h-28 animate-pulse rounded-lg bg-card" />;
  }

  const usedShare = Math.min(100, saved.quota ? (saved.used / saved.quota) * 100 : 0);

  return (
    <section aria-labelledby="account-files">
      <h3 id="account-files" className="font-display text-2xl font-semibold text-navy">
        Saved files
      </h3>
      {!user ? (
        <>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            The calculator and conversions work without an account. Saving an estimate or a converted file needs your Gmail.
            Google asks for the password on its own page.
          </p>
          <button
            type="button"
            onClick={() => {
              setStatus("");
              void signIn("grok-google", { callbackURL: "/" }).catch((error: unknown) => {
                setStatus(error instanceof Error ? error.message : "Sign-in could not start. Allow pop-ups and try again.");
              });
            }}
            className="mt-4 rounded-md bg-navy px-4 py-2.5 text-sm font-semibold text-on-navy"
          >
            Continue with Gmail
          </button>
          {status ? <p className="mt-3 text-sm text-navy">{status}</p> : null}
        </>
      ) : !gmail ? (
        <p className="mt-2 text-sm text-muted">Signed in as {user.primaryEmail}. Saving is limited to a @gmail.com address.</p>
      ) : (
        <>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted">
              Saved for {user.primaryEmail}. {formatMb(saved.used)} of {formatMb(saved.quota)} used. Each file can be up to 4.5 MB.
            </p>
            <UserButton />
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line" aria-hidden="true">
            <div className="h-full bg-navy" style={{ width: `${usedShare}%` }} />
          </div>
          <button
            type="button"
            disabled={!file}
            onClick={() => {
              if (!file) return;
              setStatus("Saving…");
              saveFile({ data: file })
                .then(() => refresh())
                .then(() => setStatus(`Saved ${file.name}.`))
                .catch((error: unknown) => {
                  setStatus(error instanceof Error ? error.message : "Could not save.");
                });
            }}
            className="mt-4 rounded-md bg-navy px-4 py-2.5 text-sm font-semibold text-on-navy disabled:opacity-50"
          >
            {file ? `Save ${file.name}` : "Convert a file or prepare an estimate first"}
          </button>
          {status ? <p className="mt-3 text-sm text-navy">{status}</p> : null}
          <ul className="mt-4 grid gap-2">
            {saved.files.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 rounded-md border border-line bg-card px-3 py-2">
                <span>
                  <span className="block text-sm font-semibold text-navy">{item.name}</span>
                  <span className="text-xs text-muted">
                    {item.kind}
                    {item.bytes ? ` · ${formatMb(item.bytes)}` : ""}
                  </span>
                </span>
                <span className="flex gap-3">
                  <button
                    type="button"
                    className="text-sm font-semibold text-navy"
                    onClick={() => {
                      readSavedFile({ data: item.id })
                        .then((fileRow) => {
                          const binary = atob(fileRow.content);
                          const bytes = new Uint8Array(binary.length);
                          for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
                          download(new Blob([bytes]), fileRow.name);
                        })
                        .catch(() => setStatus("Could not download that file."));
                    }}
                  >
                    Download
                  </button>
                  <button
                    type="button"
                    className="text-sm font-semibold text-muted"
                    onClick={() => {
                      deleteSavedFile({ data: item.id })
                        .then(() => refresh())
                        .then(() => setStatus(`Deleted ${item.name}.`))
                        .catch(() => setStatus("Could not delete that file."));
                    }}
                  >
                    Delete
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function mimeFor(name: string) {
  if (name.endsWith(".pdf")) return "application/pdf";
  if (name.endsWith(".docx")) return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  if (name.endsWith(".png")) return "image/png";
  if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return "image/jpeg";
  return "text/plain";
}

function DrivePanel({ file }: { file: ReadyFile | null }) {
  const [view, setView] = useState<DriveView | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = view?.state === "pending";
  const wait = useRefetchWhenConnectorReady(pending, refresh);

  function refresh() {
    return loadDrive()
      .then(setView)
      .catch(() =>
        setView({
          state: "error",
          message: "Google Drive could not be reached.",
          folderId: null,
          files: [],
        }),
      );
  }

  useEffect(() => {
    void refresh();
  }, []);

  const message =
    wait === "not_embedded"
      ? "Open this site from Grok to connect Google Drive and Gmail."
      : wait === "timed_out"
        ? "Still connecting. Allow Google Drive for this app in the Grok preview, then try again."
        : (view?.message ?? "Connecting to Google Drive…");

  return (
    <section aria-labelledby="drive-heading">
      <h3 id="drive-heading" className="font-display text-2xl font-semibold text-navy">
        Google Drive
      </h3>
      <p className="mt-2 text-sm leading-relaxed text-muted">{message}</p>
      {view?.detail ? <p className="mt-1 text-xs text-muted">{view.detail}</p> : null}
      {view?.state === "login" ? (
        <button
          type="button"
          className="mt-4 rounded-md bg-navy px-4 py-2.5 text-sm font-semibold text-on-navy"
          onClick={() => {
            redirectToLoginIfRequired({
              ok: false,
              data: null,
              loginRequired: true,
              loginUrl: view.loginUrl,
            });
          }}
        >
          Continue with Grok
        </button>
      ) : null}
      {view?.state === "error" || wait === "timed_out" ? (
        <button
          type="button"
          className="mt-4 rounded-md border border-line bg-card px-4 py-2.5 text-sm font-semibold text-navy"
          onClick={() => {
            setNote("");
            void refresh();
          }}
        >
          Try again
        </button>
      ) : null}
      <button
        type="button"
        disabled={!file || pending || busy || view?.state !== "ready"}
        onClick={() => {
          if (!file) return;
          setBusy(true);
          setNote("Connecting the Nirmata Group folder…");
          saveToDrive({ data: { name: file.name, data: file.data, mime: mimeFor(file.name) } })
            .then((next) => {
              setView(next);
              setNote(next.message);
            })
            .catch((error: unknown) => setNote(error instanceof Error ? error.message : "Could not connect Google Drive."))
            .finally(() => setBusy(false));
        }}
        className="mt-4 rounded-md bg-navy px-4 py-2.5 text-sm font-semibold text-on-navy disabled:opacity-50"
      >
        {busy ? "Connecting…" : file ? `Save ${file.name} to Drive` : "Prepare a file, then connect Drive"}
      </button>
      {note ? <p className="mt-3 text-sm text-navy">{note}</p> : null}
      {view && view.files.length > 0 ? (
        <ul className="mt-4 grid gap-2">
          {view.files.map((item) => (
            <li key={item.id} className="rounded-md border border-line bg-card px-3 py-2 text-sm">
              {item.link ? (
                <a href={item.link} className="font-semibold text-navy" target="_blank" rel="noreferrer">
                  {item.name}
                </a>
              ) : (
                <span className="font-semibold text-navy">{item.name}</span>
              )}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
