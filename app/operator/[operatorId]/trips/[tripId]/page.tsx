import type { Metadata } from "next";
import TripDetailPage from "@/components/operator/trips/trip-detail-page";

export const metadata: Metadata = {
  title: "Trip Details | TransitFlow Operator",
  description: "Review trip snapshots and perform permitted trip status actions.",
};

export default function Page() {
  return <TripDetailPage />;
}
