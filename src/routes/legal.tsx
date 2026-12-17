import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/components/site/home";

export const Route = createFileRoute("/legal")({
  component: LegalPage,
  head: () => ({
    meta: [
      { title: "Legal Services · Nirmata Group" },
      {
        name: "description",
        content: "Construction legal services, arbitration, documentation and personal court matters.",
      },
    ],
  }),
});

function LegalPage() {
  return <HomePage section="legal" />;
}
