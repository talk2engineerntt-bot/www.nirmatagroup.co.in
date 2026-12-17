import { createServerFn } from "@tanstack/react-start";

export type LetterDraft = {
  reference: string;
  date: string;
  to: string;
  subject: string;
  references: string;
  salutation: string;
  body: string;
  closing: string;
  firm: string;
  signatory: string;
  designation: string;
  enclosures: string;
  copies: string;
};

function clean(input: unknown) {
  if (!input || typeof input !== "object") throw new Error("Describe the letter first.");
  const { prompt, examples, today } = input as { prompt?: unknown; examples?: unknown; today?: unknown };
  if (typeof prompt !== "string" || prompt.trim().length < 8 || prompt.length > 12000) {
    throw new Error("Describe the letter in a few lines.");
  }
  const prior = Array.isArray(examples)
    ? examples
        .filter((item): item is string => typeof item === "string")
        .slice(0, 3)
        .map((item) => item.slice(0, 600))
    : [];
  const day = typeof today === "string" && today.trim().length < 40 ? today.trim() : "";
  return { prompt: prompt.trim(), examples: prior, today: day };
}

function asLetter(value: unknown): LetterDraft {
  const row = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const text = (key: string) => (typeof row[key] === "string" ? row[key].trim() : "");
  const body = text("body");
  if (body.length < 20) throw new Error("The draft was too short. Try the prompt again.");
  return {
    reference: text("reference"),
    date: text("date"),
    to: text("to"),
    subject: text("subject"),
    salutation: text("salutation") || "Respected Sir,",
    body,
    closing: text("closing") || "Thanking you,\nYours faithfully,",
    firm: text("firm") || "For VISTAR AEC CONSULTANTS LLP",
    signatory: text("signatory") || "Authorized Signatory",
    designation: text("designation"),
    references: text("references"),
    enclosures: text("enclosures"),
    copies: text("copies"),
  };
}

export const draftLetter = createServerFn({ method: "POST" })
  .validator(clean)
  .handler(async ({ data }) => {
    const apiKey = process.env.XAI_API_KEY;
    if (!apiKey) return { ok: false as const, error: "Letter writing is not available right now." };
    const memory = data.examples.length
      ? `Earlier letters from this office, for tone only. Do not copy their facts:\n${data.examples.map((item, index) => `${index + 1}. ${item}`).join("\n")}`
      : "This is the first letter in the record.";
    const response = await fetch("https://api.x.ai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: "grok-4.5",
        temperature: 0.2,
        max_tokens: 2600,
        messages: [
          {
            role: "system",
            content:
              "You draft formal A4 letters in the house style of Vistar AEC Consultants LLP, Project Development Management Consultant. Match this structure exactly. Use only facts given in the request. Never invent names, amounts, file numbers or site details. Where a fact is missing, write ______. If no date is given, use the date supplied below, in the form Thursday, 19 November 2026. Kannada text in references must be copied exactly when the request includes it. Return only JSON with string fields: reference (number only, no label), date (no label), to (address lines separated by \\n, without the word To), subject, references (numbered lines separated by \\n, or empty), salutation, body (paragraphs separated by a blank line; numbered requests as lines starting with 1. ), closing (usually Thanking you,\\nYours faithfully,), firm (usually For VISTAR AEC CONSULTANTS LLP), signatory (usually Authorized Signatory), designation (role and project lines separated by \\n), enclosures (numbered lines or None), copies (numbered copy-to lines). No markdown.",
          },
          {
            role: "user",
            content: `${memory}\n\nToday's date: ${data.today || "not supplied"}\n\nWrite this letter:\n${data.prompt}`,
          },
        ],
      }),
    });
    if (!response.ok) return { ok: false as const, error: "The letter could not be drafted. Try again." };
    const payload = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    const raw = payload.choices?.[0]?.message?.content ?? "";
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start < 0 || end <= start) return { ok: false as const, error: "The draft was not usable. Try again." };
    try {
      return { ok: true as const, letter: asLetter(JSON.parse(raw.slice(start, end + 1))) };
    } catch {
      return { ok: false as const, error: "The draft was not usable. Try again." };
    }
  });
