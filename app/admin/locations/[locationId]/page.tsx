import type { Metadata } from "next";
import AdminLocationDetailPage from "@/components/admin/locations/location-detail-page";

export const metadata: Metadata = {
  title: "Location Details | TransitFlow Admin",
  description: "View, edit, and manage a TransitFlow catalogue location.",
};

export default function Page() {
  return <AdminLocationDetailPage />;
}
