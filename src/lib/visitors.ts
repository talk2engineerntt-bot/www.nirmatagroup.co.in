import { createServerFn } from "@tanstack/react-start";

export const touchVisitors = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    const count = Boolean(
      input && typeof input === "object" && "count" in input && (input as { count: unknown }).count,
    );
    return { count };
  })
  .handler(async ({ data }) => {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    const rows = data.count
      ? await sql<{ visitors: number }>`
          update site_stats set visitors = visitors + 1 where id = 1 returning visitors
        `
      : await sql<{ visitors: number }>`select visitors from site_stats where id = 1`;
    return rows[0]?.visitors ?? 5000;
  });
