import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { createServerFn } from "@tanstack/react-start";
import { deleteCookie, getCookie, setCookie } from "@tanstack/react-start/server";
import { env } from "@/lib/env.server";

const COOKIE = "nirmata_shop";

function mobile(raw: string) {
  const digits = raw.replace(/\D/g, "");
  const local =
    digits.length === 12 && digits.startsWith("91")
      ? digits.slice(2)
      : digits.length === 11 && digits.startsWith("0")
        ? digits.slice(1)
        : digits;
  if (!/^[6-9]\d{9}$/.test(local)) throw new Error("Enter a 10-digit mobile number.");
  return local;
}

function smsError(payload: { message?: unknown } | null) {
  const message = payload?.message;
  if (Array.isArray(message)) return message.map(String).join(" ");
  if (typeof message === "string" && message.trim()) return message;
  return "The SMS provider did not send the code.";
}

async function sendSms(phone: string, code: string) {
  const { fast2smsKey } = await import("@/lib/sms.server");
  const fast2 = env("FAST2SMS_API_KEY") || fast2smsKey;
  if (fast2) {
    const response = await fetch("https://www.fast2sms.com/dev/bulkV2", {
      method: "POST",
      headers: { authorization: fast2, "Content-Type": "application/json" },
      body: JSON.stringify({
        route: "otp",
        variables_values: code,
        flash: 0,
        numbers: phone,
      }),
    });
    const payload = (await response.json().catch(() => null)) as { return?: boolean; message?: unknown } | null;
    if (!response.ok || payload?.return === false) throw new Error(smsError(payload));
    return true;
  }
  const msg91 = env("MSG91_AUTHKEY");
  const template = env("MSG91_TEMPLATE_ID");
  if (msg91 && template) {
    const url = new URL("https://control.msg91.com/api/v5/otp");
    url.searchParams.set("template_id", template);
    url.searchParams.set("mobile", `91${phone}`);
    url.searchParams.set("otp", code);
    const response = await fetch(url, { headers: { authkey: msg91 } });
    if (!response.ok) throw new Error("The SMS provider did not send the code.");
    return true;
  }
  return false;
}

function hashCode(phone: string, code: string) {
  return createHash("sha256").update(`${phone}:${code}`).digest("hex");
}

async function db() {
  const { getSql } = await import("@/lib/db");
  const sql = await getSql();
  await sql.query(`create table if not exists shop_otp (
    phone text primary key,
    code_hash text not null,
    expires_at timestamptz not null
  )`);
  await sql.query(`create table if not exists shop_sessions (
    token text primary key,
    phone text not null,
    created_at timestamptz not null default now()
  )`);
  await sql.query(`create table if not exists shop_data (
    phone text primary key,
    cart text not null default '{}',
    searches text not null default '[]'
  )`);
  return sql;
}

async function phoneFromCookie() {
  const token = getCookie(COOKIE);
  if (!token) return null;
  const sql = await db();
  const rows = await sql<{ phone: string }>`select phone from shop_sessions where token = ${token}`;
  return rows[0]?.phone ?? null;
}

export const requestShopOtp = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    if (!input || typeof input !== "object" || !("phone" in input) || typeof input.phone !== "string") {
      throw new Error("Enter a 10-digit mobile number.");
    }
    return { phone: mobile(input.phone) };
  })
  .handler(async ({ data }) => {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const sql = await db();
    await sql`
      insert into shop_otp (phone, code_hash, expires_at)
      values (${data.phone}, ${hashCode(data.phone, code)}, now() + interval '5 minutes')
      on conflict (phone) do update set code_hash = excluded.code_hash, expires_at = excluded.expires_at
    `;
    let reason = "";
    try {
      const sent = await sendSms(data.phone, code);
      if (sent) return { ok: true as const, sent: true as const };
    } catch (error) {
      reason = error instanceof Error ? error.message : "The SMS provider did not send the code.";
    }
    return { ok: true as const, sent: false as const, code, reason };
  });

export const verifyShopOtp = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    if (!input || typeof input !== "object" || !("phone" in input) || !("code" in input)) {
      throw new Error("Enter the 6-digit code.");
    }
    const phone = mobile(String((input as { phone: unknown }).phone ?? ""));
    const code = String((input as { code: unknown }).code ?? "").replace(/\D/g, "");
    if (!/^\d{6}$/.test(code)) throw new Error("Enter the 6-digit code.");
    return { phone, code };
  })
  .handler(async ({ data }) => {
    const sql = await db();
    const rows = await sql<{ code_hash: string; expires_at: string | Date }>`
      select code_hash, expires_at from shop_otp where phone = ${data.phone}
    `;
    const row = rows[0];
    const expires = row ? new Date(row.expires_at).getTime() : 0;
    const expected = Buffer.from(row?.code_hash ?? "");
    const actual = Buffer.from(hashCode(data.phone, data.code));
    const match = expected.length === actual.length && timingSafeEqual(expected, actual);
    if (!row || expires < Date.now() || !match) throw new Error("That code is wrong or has expired.");
    const token = randomBytes(24).toString("hex");
    await sql`delete from shop_otp where phone = ${data.phone}`;
    await sql`insert into shop_sessions (token, phone) values (${token}, ${data.phone})`;
    await sql`
      insert into shop_data (phone, cart, searches) values (${data.phone}, '{}', '[]')
      on conflict (phone) do nothing
    `;
    setCookie(COOKIE, token, { httpOnly: true, path: "/", sameSite: "lax", maxAge: 60 * 60 * 24 * 30 });
    return { ok: true as const, phone: data.phone };
  });

export const getShopSession = createServerFn({ method: "GET" }).handler(async () => {
  const phone = await phoneFromCookie();
  return { phone };
});

export const signOutShop = createServerFn({ method: "POST" }).handler(async () => {
  const token = getCookie(COOKIE);
  if (token) {
    const sql = await db();
    await sql`delete from shop_sessions where token = ${token}`;
  }
  deleteCookie(COOKIE, { path: "/" });
  return { ok: true as const };
});

function readJson<T>(value: unknown, fallback: T): T {
  if (typeof value !== "string") return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export const loadShopData = createServerFn({ method: "GET" }).handler(async () => {
  const phone = await phoneFromCookie();
  if (!phone) return { phone: null, cart: {} as Record<string, number>, searches: [] as string[] };
  const sql = await db();
  const rows = await sql<{ cart: string; searches: string }>`select cart, searches from shop_data where phone = ${phone}`;
  const cart = readJson<Record<string, number>>(rows[0]?.cart, {});
  const searches = readJson<string[]>(rows[0]?.searches, []).filter((item) => typeof item === "string").slice(0, 8);
  return { phone, cart, searches };
});

export const saveShopData = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    if (!input || typeof input !== "object") throw new Error("Nothing to save.");
    const source = input as { cart?: unknown; searches?: unknown };
    const cart: Record<string, number> = {};
    if (source.cart && typeof source.cart === "object") {
      for (const [name, qty] of Object.entries(source.cart).slice(0, 40)) {
        const count = typeof qty === "number" ? Math.floor(qty) : 0;
        if (name.trim() && count > 0 && count < 100) cart[name.slice(0, 80)] = count;
      }
    }
    const searches = Array.isArray(source.searches)
      ? source.searches
          .filter((item): item is string => typeof item === "string")
          .map((item) => item.trim().slice(0, 40))
          .filter(Boolean)
          .slice(0, 8)
      : [];
    return { cart, searches };
  })
  .handler(async ({ data }) => {
    const phone = await phoneFromCookie();
    if (!phone) return { ok: false as const };
    const sql = await db();
    await sql`
      insert into shop_data (phone, cart, searches)
      values (${phone}, ${JSON.stringify(data.cart)}, ${JSON.stringify(data.searches)})
      on conflict (phone) do update set cart = excluded.cart, searches = excluded.searches
    `;
    return { ok: true as const };
  });
