import type { Metadata } from "next";
import RouteDetailPage from "@/components/operator/routes/route-detail-page";

export const metadata: Metadata = {
  title: "Route Details | TransitFlow Operator",
  description: "View and update route stops, timings and fares.",
};

export default function Page() {
  return <RouteDetailPage />;
}
