import type { Metadata } from "next";
import BusesPage from "@/components/operator/buses/buses-page";

export const metadata: Metadata = {
  title: "Buses | TransitFlow Operator",
  description: "Search and manage the vehicles in this TransitFlow operator fleet.",
};

export default function Page() {
  return <BusesPage />;
}
