import type { Metadata } from "next";
import TripsPage from "@/components/operator/trips/trips-page";

export const metadata: Metadata = {
  title: "Trips | TransitFlow Operator",
  description: "Review dated departures and trip operations.",
};

export default function Page() {
  return <TripsPage />;
}
