import type { Metadata } from "next";
import BusDetailPage from "@/components/operator/buses/bus-detail-page";

export const metadata: Metadata = {
  title: "Bus Details | TransitFlow Operator",
  description: "View and update a vehicle in this TransitFlow operator fleet.",
};

export default function Page() {
  return <BusDetailPage />;
}
