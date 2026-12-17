import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";

const MAX_CONTENT = 6_000_000;
export const STORAGE_QUOTA = 200 * 1024 * 1024;

function fileBytes(data: string) {
  const padding = data.endsWith("==") ? 2 : data.endsWith("=") ? 1 : 0;
  return Math.max(0, Math.floor((data.length * 3) / 4) - padding);
}

function cleanSave(input: unknown) {
  if (!input || typeof input !== "object") throw new Error("Invalid file");
  const { name, kind, data } = input as { name?: unknown; kind?: unknown; data?: unknown };
  if (typeof name !== "string" || name.trim().length < 1 || name.length > 180) throw new Error("Invalid name");
  if (typeof kind !== "string" || kind.length > 40) throw new Error("Invalid kind");
  if (typeof data !== "string" || data.length < 1 || data.length > MAX_CONTENT) {
    throw new Error("Each file must be under 4.5 MB. The 200 MB limit is the total for this account.");
  }
  return { name: name.trim(), kind, data, bytes: fileBytes(data) };
}

async function gmailFor(userId: string) {
  const { getSql } = await import("@/lib/db");
  const sql = await getSql();
  const rows = await sql<{ email: string }>`select email from "user" where id = ${userId}`;
  const email = rows[0]?.email?.toLowerCase() ?? "";
  if (!email.endsWith("@gmail.com") && !email.endsWith("@googlemail.com")) {
    throw new Error("Sign in with a Gmail address to save files.");
  }
  return { sql, email };
}

export const listSavedFiles = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { sql } = await gmailFor(context.userId);
    const files = await sql<{ id: string; name: string; kind: string; bytes: number; created_at: string }>`
      select id, name, kind, bytes, created_at::text as created_at
      from user_files
      where user_id = ${context.userId}
      order by created_at desc
      limit 200
    `;
    const totals = await sql<{ used: number }>`
      select coalesce(sum(bytes), 0)::int as used from user_files where user_id = ${context.userId}
    `;
    return { files, used: Number(totals[0]?.used ?? 0), quota: STORAGE_QUOTA };
  });

export const saveFile = createServerFn({ method: "POST" })
  .validator(cleanSave)
  .middleware([authMiddleware])
  .handler(async ({ context, data }) => {
    const { sql } = await gmailFor(context.userId);
    const id = crypto.randomUUID();
    const inserted = await sql<{ id: string }>`
      insert into user_files (id, user_id, name, kind, content, bytes)
      select ${id}, ${context.userId}, ${data.name}, ${data.kind}, ${data.data}, ${data.bytes}
      where (
        select coalesce(sum(bytes), 0) from user_files where user_id = ${context.userId}
      ) + ${data.bytes} <= ${STORAGE_QUOTA}
      returning id
    `;
    if (!inserted[0]) throw new Error("This account has used its 200 MB. Delete a saved file, then try again.");
    return { id };
  });

export const deleteSavedFile = createServerFn({ method: "POST" })
  .validator((id: unknown) => {
    if (typeof id !== "string" || id.length < 8) throw new Error("Invalid file");
    return id;
  })
  .middleware([authMiddleware])
  .handler(async ({ context, data }) => {
    const { sql } = await gmailFor(context.userId);
    await sql`delete from user_files where id = ${data} and user_id = ${context.userId}`;
    return { ok: true };
  });

export const readSavedFile = createServerFn({ method: "POST" })
  .validator((id: unknown) => {
    if (typeof id !== "string" || id.length < 8) throw new Error("Invalid file");
    return id;
  })
  .middleware([authMiddleware])
  .handler(async ({ context, data }) => {
    const { sql } = await gmailFor(context.userId);
    const rows = await sql<{ name: string; content: string }>`
      select name, content from user_files where id = ${data} and user_id = ${context.userId}
    `;
    if (!rows[0]) throw new Error("File not found");
    return rows[0];
  });
