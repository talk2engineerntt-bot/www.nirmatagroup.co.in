import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/components/site/home";

export const Route = createFileRoute("/")({
  component: HomePage,
  head: () => ({
    meta: [
      { title: "Nirmata Group · Engineers & Contractors" },
      {
        name: "description",
        content:
          "A trusted partner for infrastructure and construction solutions. Engineering, contracting and consultancy from Belagavi for government, institutional and private projects.",
      },
    ],
  }),
});
