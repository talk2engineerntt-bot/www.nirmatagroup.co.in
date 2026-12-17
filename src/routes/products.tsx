import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/components/site/home";

export const Route = createFileRoute("/products")({
  component: ProductsPage,
  head: () => ({
    meta: [
      { title: "SAKHI Products · Nirmata Group" },
      { name: "description", content: "SAKHI Products: food, pooja, home essentials, personal care and eco-friendly goods." },
    ],
  }),
});

function ProductsPage() {
  return <HomePage section="products" />;
}
