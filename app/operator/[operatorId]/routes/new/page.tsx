import type { Metadata } from "next";
import RouteCreatePage from "@/components/operator/routes/route-create-page";

export const metadata: Metadata = {
  title: "Add Route | TransitFlow Operator",
  description: "Create an ordered route and configure directional fares.",
};

export default function Page() {
  return <RouteCreatePage />;
}
