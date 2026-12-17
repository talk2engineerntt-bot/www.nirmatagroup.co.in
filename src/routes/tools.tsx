import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/components/site/home";

export const Route = createFileRoute("/tools")({
  component: ToolsPage,
  head: () => ({
    meta: [
      { title: "Engineering Tools · Nirmata Group" },
      { name: "description", content: "GST invoice, letter writer and other engineering tools." },
    ],
  }),
});

function ToolsPage() {
  return <HomePage section="tools" />;
}
