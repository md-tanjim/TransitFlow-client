import type { Metadata } from "next";
import TripCreatePage from "@/components/operator/trips/trip-create-page";

export const metadata: Metadata = {
  title: "Create Trip | TransitFlow Operator",
  description: "Create a manually scheduled dated departure.",
};

export default function Page() {
  return <TripCreatePage />;
}
