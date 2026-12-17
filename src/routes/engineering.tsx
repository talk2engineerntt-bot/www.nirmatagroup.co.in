import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/components/site/home";

export const Route = createFileRoute("/engineering")({
  component: EngineeringPage,
  head: () => ({
    meta: [
      { title: "Engineering Services · Nirmata Group" },
      {
        name: "description",
        content: "Surveying, soil testing, planning, DPR, design, estimation and consultation.",
      },
    ],
  }),
});

function EngineeringPage() {
  return <HomePage section="engineering" />;
}
