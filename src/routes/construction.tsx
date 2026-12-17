import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/components/site/home";

export const Route = createFileRoute("/construction")({
  component: ConstructionPage,
  head: () => ({
    meta: [
      { title: "Construction Services · Nirmata Group" },
      {
        name: "description",
        content: "Sub contract, item rate, back to back, manpower and machinery.",
      },
    ],
  }),
});

function ConstructionPage() {
  return <HomePage section="construction" />;
}
