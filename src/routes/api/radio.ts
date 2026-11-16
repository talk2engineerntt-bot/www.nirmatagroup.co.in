import { createFileRoute } from "@tanstack/react-router";

const ALLOWED = [
  "https://d3r9rhourdc02u.cloudfront.net/assets/radio/airbang01/",
  "https://d3r9rhourdc02u.cloudfront.net/assets/radio/airdelhi03/",
  "https://d3r9rhourdc02u.cloudfront.net/assets/radio/airdelhi01/",
];

function allowed(url: string) {
  return ALLOWED.some((prefix) => url.startsWith(prefix));
}

export const Route = createFileRoute("/api/radio")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const target = new URL(request.url).searchParams.get("u");
        if (!target || !allowed(target)) return new Response("Not found", { status: 404 });

        const upstream = await fetch(target, {
          headers: { accept: "*/*", "user-agent": "Mozilla/5.0" },
        });
        if (!upstream.ok) return new Response("Unavailable", { status: 502 });

        const type = upstream.headers.get("content-type") ?? "";
        if (type.includes("mpegurl") || target.endsWith(".m3u8")) {
          const text = await upstream.text();
          const base = target.slice(0, target.lastIndexOf("/") + 1);
          const rewritten = text
            .split("\n")
            .map((line) => {
              const trimmed = line.trim();
              if (!trimmed || trimmed.startsWith("#")) return line;
              const absolute = new URL(trimmed, base).toString();
              if (!allowed(absolute)) return line;
              return `/api/radio?u=${encodeURIComponent(absolute)}`;
            })
            .join("\n");
          return new Response(rewritten, {
            headers: {
              "content-type": "application/vnd.apple.mpegurl",
              "cache-control": "no-store",
            },
          });
        }

        return new Response(upstream.body, {
          headers: {
            "content-type": type || "audio/aac",
            "cache-control": "no-store",
          },
        });
      },
    },
  },
});
