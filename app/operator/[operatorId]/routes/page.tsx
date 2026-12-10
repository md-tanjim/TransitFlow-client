import type { Metadata } from "next";
import RoutesPage from "@/components/operator/routes/routes-page";

export const metadata: Metadata = {
  title: "Routes | TransitFlow Operator",
  description: "Search and manage route stops, timings and fares for this operator.",
};

export default function Page() {
  return <RoutesPage />;
}
