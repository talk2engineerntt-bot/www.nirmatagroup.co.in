import { createServerFn } from "@tanstack/react-start";
import { env } from "@/lib/env.server";

const ORDER_NUMBERS = ["9187596374", "919740081540"] as const;

type Line = { name: string; qty: number };

function orderBody(lines: Line[]) {
  const list = lines.map((line, index) => `${index + 1}. ${line.name} — Qty ${line.qty}`).join("\n");
  return ["Hello Nirmata Group,", "", "I would like to order your SAKHI Home products.", "", list, "", "Thank you."].join(
    "\n",
  );
}

function readLines(input: unknown): Line[] {
  if (!input || typeof input !== "object" || !("lines" in input) || !Array.isArray((input as { lines: unknown }).lines)) {
    throw new Error("Add at least one product.");
  }
  const lines = (input as { lines: unknown[] }).lines.slice(0, 40).flatMap((row) => {
    if (!row || typeof row !== "object") return [];
    const name = "name" in row && typeof row.name === "string" ? row.name.trim().slice(0, 80) : "";
    const qty = "qty" in row && typeof row.qty === "number" ? Math.floor(row.qty) : 0;
    if (!name || qty < 1 || qty > 99) return [];
    return [{ name, qty }];
  });
  if (!lines.length) throw new Error("Add at least one product.");
  return lines;
}

async function postMessage(token: string, phoneId: string, to: string, recipientType: "individual" | "group", body: string) {
  const response = await fetch(`https://graph.facebook.com/v22.0/${phoneId}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: recipientType,
      to,
      type: "text",
      text: { body },
    }),
  });
  const payload = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
  if (!response.ok) {
    throw new Error(payload?.error?.message || "WhatsApp did not accept the order.");
  }
}

export const sendSakhiOrder = createServerFn({ method: "POST" })
  .validator(readLines)
  .handler(async ({ data }) => {
    const token = env("WHATSAPP_TOKEN");
    const phoneId = env("WHATSAPP_PHONE_NUMBER_ID");
    if (!token || !phoneId) {
      return {
        ok: false as const,
        error:
          "WhatsApp Business is not connected. Add WHATSAPP_TOKEN and WHATSAPP_PHONE_NUMBER_ID on the server. Add WHATSAPP_GROUP_ID to post into a group.",
      };
    }
    const groupId = env("WHATSAPP_GROUP_ID");
    const targets = groupId
      ? [{ to: groupId, recipientType: "group" as const }]
      : ORDER_NUMBERS.map((to) => ({ to, recipientType: "individual" as const }));
    const body = orderBody(data);
    try {
      for (const target of targets) {
        await postMessage(token, phoneId, target.to, target.recipientType, body);
      }
    } catch (error) {
      return { ok: false as const, error: error instanceof Error ? error.message : "WhatsApp did not accept the order." };
    }
    return { ok: true as const, sent: targets.length, group: Boolean(groupId) };
  });
